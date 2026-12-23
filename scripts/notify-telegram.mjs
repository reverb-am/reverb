// Telegram-бот. Запускается роботом после сборки:
//  • редактору в личку — итоги дня, карточка и кнопки «Опубликовать в X» (hy/ru/en);
//  • в канал (если TELEGRAM_AUTOPUBLISH=1) — пять главных сюжетов со ссылками.
//
//   node scripts/notify-telegram.mjs              обычный запуск
//   node scripts/notify-telegram.mjs --dry-run    показать, что будет отправлено
//   node scripts/notify-telegram.mjs --whoami     узнать свой chat_id (сначала напиши боту /start)
//   node scripts/notify-telegram.mjs --error "…"  тревога редактору, если сбор упал
//
// Секреты: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID; для канала — TELEGRAM_CHANNEL_ID и TELEGRAM_AUTOPUBLISH=1.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../src/config.mjs";
import { loadDays, loadHidden, resolveDay } from "../src/data.mjs";
import { MORE_LINK, editorSummary, telegramPost, xIntent, xPost } from "../src/digest.mjs";
import { pollButtons } from "../src/bot.mjs";
import { isYmd, todayIn } from "../src/lib/dates.mjs";
import { POLL, loadPolls, pickPoll } from "../src/polls.mjs";
import { paths } from "../src/render/context.mjs";
import { resonance } from "../src/resonance.mjs";

const args = process.argv.slice(2);
const has = (f) => args.includes(`--${f}`);
const dry = has("dry-run");
const cfg = loadConfig();
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT = process.env.TELEGRAM_CHAT_ID;
const CHANNEL = process.env.TELEGRAM_CHANNEL_ID;
const AUTOPUBLISH = process.env.TELEGRAM_AUTOPUBLISH === "1";
const CHANNEL_LANG = process.env.TELEGRAM_LANG || cfg.site.defaultLanguage;

async function tg(method, payload, photo) {
  if (dry) {
    const shown = { ...payload };
    if (photo) shown.photo = `<${photo.name}, ${photo.data.length} байт>`;
    console.log(`\n── ${method} ──\n${JSON.stringify(shown, null, 2)}`);
    return { ok: true };
  }
  const url = `https://api.telegram.org/bot${TOKEN}/${method}`;
  let res;
  if (photo) {
    const form = new FormData();
    for (const [k, v] of Object.entries(payload)) form.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    form.append("photo", new Blob([photo.data], { type: "image/png" }), photo.name);
    res = await fetch(url, { signal: AbortSignal.timeout(30000), method: "POST", body: form });
  } else {
    res = await fetch(url, { signal: AbortSignal.timeout(30000), method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  }
  const body = await res.json().catch(() => ({}));
  if (!body.ok) throw new Error(`Telegram ${method}: ${body.description || res.status}`);
  return body;
}

if (!TOKEN && !dry) {
  console.log("TELEGRAM_BOT_TOKEN не задан — уведомления пропущены.");
  process.exit(0);
}

// ── узнать chat_id ──
if (has("whoami")) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/getUpdates`, { signal: AbortSignal.timeout(30000) }).then((r) => r.json());
  const chats = new Map();
  for (const u of res.result || []) {
    const c = u.message?.chat || u.channel_post?.chat || u.my_chat_member?.chat;
    if (c) chats.set(c.id, c.title || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.username);
  }
  if (!chats.size) console.log("Сообщений нет. Напиши своему боту /start (или добавь его в канал) и запусти ещё раз.");
  for (const [id, name] of chats) console.log(`${id}\t${name}`);
  process.exit(0);
}

// ── тревога ──
if (has("error")) {
  const text = args[args.indexOf("--error") + 1] || "Ежедневный сбор не удался.";
  const run = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null;
  await tg("sendMessage", {
    chat_id: CHAT,
    text: `⚠️ ${cfg.site.brand.ru}: ${text}\n\nПроверьте последний опубликованный выпуск на сайте.${run ? `\nЛог: ${run}` : ""}`,
    disable_web_page_preview: true,
  });
  process.exit(0);
}

// ── утренняя сводка ──
const hidden = loadHidden(cfg.dataDir);
const requestedDate = process.env.RANK_DATE;
if (requestedDate && !isYmd(requestedDate)) throw new Error("Неверная дата сводки");
const saved = loadDays(cfg.dataDir).find((d) => !requestedDate || d.date === requestedDate);
const day = saved && resolveDay(saved, hidden, { page: cfg.site.topN, cap: cfg.site.maxPerAuthor });
if (!day?.stories.length) {
  if (requestedDate) throw new Error(`Нет выпуска за ${requestedDate} для сводки`);
  console.log("Нет данных для сводки.");
  process.exit(0);
}
/** Карточка дня: из готовой сборки, а если её рядом нет (робот) — с уже опубликованного сайта. */
async function card(lang) {
  const name = `${day.date}-${lang}.png`;
  const file = join(cfg.distDir, paths.ogDay(lang, day.date).slice(1));
  if (existsSync(file)) return { name, data: readFileSync(file) };
  if (dry) return null;
  try {
    const res = await fetch(cfg.siteUrl + paths.ogDay(lang, day.date), { signal: AbortSignal.timeout(20000) });
    return res.ok && res.headers.get("content-type")?.startsWith("image/") ? { name, data: Buffer.from(await res.arrayBuffer()) } : null;
  } catch { return null; }
}

if (CHAT || dry) {
  const buttons = cfg.site.languages.map((lang) => ({ text: `Опубликовать в X · ${lang.toUpperCase()}`, url: xIntent(xPost(cfg, day, lang)) }));
  const keyboard = {
    inline_keyboard: [
      ...buttons.map((b) => [b]),
      [
        { text: "Открыть сайт", url: `${cfg.siteUrl}${paths.home(cfg.site.defaultLanguage)}` },
        { text: "Студия", url: `${cfg.siteUrl}/${cfg.site.studioPath}/` },
      ],
    ],
  };
  // Опрос выходит позже: у редактора есть время его отменить.
  const next = cfg.site.poll?.enabled && cfg.site.social.telegramChannel && !requestedDate ? pickPoll(resonance(day), POLL[CHANNEL_LANG] ? CHANNEL_LANG : cfg.site.defaultLanguage, loadPolls(cfg.dataDir), hidden.polls) : null;
  if (next) keyboard.inline_keyboard.unshift(...pollButtons(next.post.id, todayIn(cfg.site.timeZone)));
  const notice = next ? `\n\n🗳 После ${cfg.site.poll.hour}:00 в канале выйдет опрос:\n${next.question}\nЗаменить или отменить можно кнопками ниже до ${cfg.site.poll.hour - 1}:30.` : "";
  const caption = `${editorSummary(cfg, day).slice(0, 1000 - notice.length)}${notice}`;
  const photo = await card("ru");
  if (photo) await tg("sendPhoto", { chat_id: CHAT, caption, reply_markup: keyboard }, photo);
  else await tg("sendMessage", { chat_id: CHAT, text: caption, reply_markup: keyboard, disable_web_page_preview: true });
  console.log("Сводка редактору отправлена.");
}

if (CHANNEL && (AUTOPUBLISH || dry)) {
  const text = telegramPost(cfg, day, CHANNEL_LANG);
  const keyboard = { inline_keyboard: [[{ text: `${MORE_LINK[CHANNEL_LANG]} →`, url: `${cfg.siteUrl}${paths.day(CHANNEL_LANG, day.date)}` }]] };
  const photo = await card(CHANNEL_LANG);
  if (photo && text.length <= 1024) {
    await tg("sendPhoto", { chat_id: CHANNEL, caption: text, parse_mode: "HTML", reply_markup: keyboard }, photo);
  } else {
    await tg("sendMessage", { chat_id: CHANNEL, text, parse_mode: "HTML", disable_web_page_preview: false });
  }
  console.log(`Пост в канал ${CHANNEL} опубликован.`);
}
