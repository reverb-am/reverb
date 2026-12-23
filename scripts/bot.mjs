// Запасной запуск бота: сам он живёт в Cloudflare (cloudflare/app.mjs). Отсюда же робот записывает решения редактора (--decide).
//
//   npm run bot             прочитать новые сообщения и ответить; если пишут — побыть на связи ещё пару минут
//   npm run bot:setup       описание, команды и значок бота (повторять после правки src/bot-text.mjs)
//   npm run bot:check       всё ли готово (ничего не отправляет)
//
// Нужны секреты TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID (твой chat_id: npm run telegram:whoami).
// Журнал робота виден всем, поэтому ни имён, ни текстов, ни номеров людей здесь не печатаем.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createBot } from "../src/bot.mjs";
import { EDITOR, T } from "../src/bot-text.mjs";
import { ROOT, loadConfig } from "../src/config.mjs";
import { loadDays, loadHidden } from "../src/data.mjs";
import { readJson, writeJson } from "../src/day-store.mjs";
import { applyDecisions, parseDecisions } from "../src/decisions.mjs";
import { readHidden, saveHidden } from "../src/hidden.mjs";
import { todayIn } from "../src/lib/dates.mjs";
import { TelegramError, telegram } from "../src/lib/telegram.mjs";
import { channelOf, planPoll, readChannel } from "../src/poll-plan.mjs";
import { loadPolls, mergePolls, pollToday, sameQuote } from "../src/polls.mjs";

const has = (name) => process.argv.includes(`--${name}`);
const cfg = loadConfig();
const { site } = cfg;
const token = process.env.TELEGRAM_BOT_TOKEN;
const owner = process.env.TELEGRAM_CHAT_ID;
const done = (text, code = 0) => { console.log(text); process.exit(code); };
const blockedFile = join(cfg.dataDir, "blocked.json");
/** Записывает решения и сообщает роботу, что делать дальше: сохранить файлы, пересобрать сайт. */
function report({ changed, rebuild }) {
  if (changed) {
    saveHidden(cfg.dataDir, store.hidden);
    if (store.blocked.size || existsSync(blockedFile)) writeJson(blockedFile, { people: [...store.blocked] });
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\nrebuild=${rebuild}\n`);
}
const store = { hidden: readHidden(cfg.dataDir), blocked: new Set(readJson(blockedFile, { people: [] }).people), log: [] };

// Решения, которые прислал бот из Cloudflare.
if (has("decide")) {
  loadHidden(cfg.dataDir); // повреждённый файл лучше заметить до записи
  const result = applyDecisions(store, parseDecisions(process.env.DECISIONS || "[]"));
  report(result);
  done(result.changed ? "Решения редактора применены." : "Менять нечего.");
}
if (!token) done("TELEGRAM_BOT_TOKEN не задан — бот пропущен.", has("check") ? 1 : 0);
const api = telegram(token);

if (has("check")) {
  const lines = [];
  const step = async (label, work, hint) => { try { lines.push(`✓ ${label}${(await work()) || ""}`); } catch (error) { lines.push(`✗ ${label}: ${error.message}\n    ${hint}`); } };
  await step("Бот отвечает", async () => { const me = await api("getMe"); if (me.username !== site.social.telegramBot) throw new Error(`токен от @${me.username}, а на сайте указан @${site.social.telegramBot}`); return `: @${me.username}`; }, "Проверь токен (npm run token) и site.config.mjs → social.telegramBot");
  await step("Редактор известен", async () => { if (!owner) throw new Error("не задан TELEGRAM_CHAT_ID"); await api("getChat", { chat_id: owner }); }, "Нажми «Старт» в чате с ботом, выполни npm run telegram:whoami и впиши число в .env → TELEGRAM_CHAT_ID");
  await step("Сообщения доходят", async () => { const w = await api("getWebhookInfo"); if (w.url && w.last_error_date && Date.now() / 1000 - w.last_error_date < 600) throw new Error(`Cloudflare: ${w.last_error_message}`); return `: ${w.url ? "бот в Cloudflare, отвечает сразу" : "Cloudflare отключён, забрать сообщения: npm run bot"}, в очереди ${w.pending_update_count}`; }, "npm run cloudflare");
  await step("Описание и команды заданы", async () => { if (!(await api("getMyCommands")).length) throw new Error("ещё нет"); }, "npm run bot:setup");
  done(lines.join("\n"), lines.some((l) => l.startsWith("✗")) ? 1 : 0);
}

if (has("setup")) {
  const instant = Boolean((await api("getWebhookInfo")).url); // бот в Cloudflare отвечает сразу, предупреждать о задержке незачем
  const list = (commands) => Object.entries(commands).map(([command, description]) => ({ command, description }));
  for (const lang of [site.defaultLanguage, ...site.languages]) {
    // Первый проход — для всех, чей язык нам неизвестен; дальше — для каждого языка.
    const code = lang === site.defaultLanguage ? {} : { language_code: lang };
    await api("setMyCommands", { commands: list(T[lang].commands), ...code });
    await api("setMyDescription", { description: instant ? T[lang].description : `${T[lang].description}\n\n${T[lang].slow}`, ...code });
    await api("setMyShortDescription", { short_description: T[lang].about, ...code });
  }
  if (owner) await api("setMyCommands", { commands: list(EDITOR.commands), scope: { type: "chat", chat_id: owner } });
  const photo = join(ROOT, "assets/brand/telegram-avatar.jpg");
  if (existsSync(photo)) await api("setMyProfilePhoto", { photo: { type: "static", photo: "attach://avatar" } }, { file: { field: "avatar", name: "avatar.jpg", type: "image/jpeg", data: readFileSync(photo) } });
  done(`Готово: описание и команды на ${site.languages.length} языках${owner ? ", команды редактора" : ""}, значок.`);
}

if (!owner) done("TELEGRAM_CHAT_ID не задан: обращения некому передать, поэтому очередь не читаем.");

// ── что бот может узнать и изменить ──
const once = (work) => { let promise; return () => (promise ||= work()); };
const snapshot = once(async () => {
  const local = join(cfg.distDir, "data/bot.json");
  if (!site.repo && existsSync(local)) return readJson(local, null); // сайт ещё не опубликован: показываем местную сборку
  try { const res = await fetch(`${cfg.siteUrl}/data/bot.json`, { signal: AbortSignal.timeout(15000) }); return res.ok ? await res.json() : null; } catch { return null; }
});
const polls = once(async () => { const saved = loadPolls(cfg.dataDir); try { return mergePolls(saved, await readChannel(cfg)); } catch { return saved; } });
const asSets = (hidden) => { const { tweets, authors, polls: skip } = hidden; return { tweets: new Set(tweets), authors: new Set(authors), polls: new Set(skip) }; };
const bot = createBot({
  site, siteUrl: cfg.siteUrl, sources: cfg.sources, owner, token, api, store, snapshot,
  today: () => todayIn(site.timeZone),
  async nextPoll(hidden) {
    const known = await polls();
    return pollToday(known, site.timeZone) ? null : planPoll(cfg, { polls: known, hidden: asSets(hidden) }).choice || null;
  },
  /** Пост скрыт — голосование по его словам тоже убираем: из канала (Telegram разрешает 48 часов) и с сайта. */
  async dropPoll(id) {
    const quote = loadDays(cfg.dataDir).map((d) => d.posts[id]?.opinion?.quote).find(Boolean);
    const poll = quote && (await polls()).find((p) => sameQuote(p.quote, quote));
    if (!poll) return null;
    return { url: poll.url, deleted: await api("deleteMessage", { chat_id: `@${channelOf(cfg)}`, message_id: poll.id }).then(() => true, () => false) };
  },
});
loadHidden(cfg.dataDir); // повреждённый файл лучше заметить до того, как что-то в него запишем

// ── очередь ──
const LIMIT = 8 * 6e4; // дольше одного запуска не сидим: следующий уже ждёт
const started = Date.now();
let offset = 0;
let heard = 0;
let failed = 0;
let lastHeard = started;
let stop = "";
for (;;) {
  // Никто не пишет — сразу уходим. Пишут — остаёмся на связи, чтобы разговор шёл без задержек.
  const quiet = heard ? (store.log.length ? 45e3 : 12e4) : 0;
  const left = Math.min(lastHeard + quiet, started + LIMIT) - Date.now();
  if (heard && left <= 0) break;
  let updates;
  try {
    updates = await api("getUpdates", { offset, timeout: heard ? Math.max(1, Math.min(25, Math.round(left / 1000))) : 0, allowed_updates: ["message", "callback_query"] }, { timeoutMs: 40000 });
  } catch (error) {
    if (error.code === 401) done("Telegram не принимает токен бота. Выпусти новый у @BotFather и обнови секрет TELEGRAM_BOT_TOKEN.", 1);
    stop = error.message;
    break;
  }
  if (!updates.length && !heard) break;
  for (const update of updates) {
    try { await bot.handle(update); } catch (error) {
      const known = error instanceof TelegramError;
      // Связь пропала — сообщение остаётся в очереди и дождётся следующего запуска.
      if (known && (error.code === 0 || error.code === 429 || error.code >= 500)) { stop = error.message; break; }
      failed++;
      console.log(`Одно обращение не обработано: ${known ? error.message : `${error.name} ${error.stack?.split("\n").find((l) => l.includes("/src/"))?.trim() || ""}`}`);
    }
    offset = update.update_id + 1;
    heard++;
    lastHeard = Date.now();
  }
  if (stop) break;
}
if (offset) await api("getUpdates", { offset, limit: 1, timeout: 0 }).catch(() => {}); // подтверждаем прочитанное
if (failed) await api("sendMessage", { chat_id: owner, text: `⚠️ Не удалось обработать обращений: ${failed}. Подробности — в журнале робота.` }).catch(() => {});

// ── что изменил редактор ──
report({ changed: store.log.length > 0, rebuild: store.log.some((d) => ["tweets", "authors"].includes(d.list)) });
console.log(`${heard ? `Обработано сообщений: ${heard}` : "Новых сообщений нет"}${store.log.length ? "; настройки изменены" : ""}${stop ? `. Остановились раньше: ${stop}` : "."}`);
