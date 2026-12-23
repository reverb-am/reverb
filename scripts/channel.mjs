// Посты в Telegram-канале проекта: утром пять главных сюжетов вчерашнего дня, вечером накал и самое острое за сегодня.
//
//   node scripts/channel.mjs --due        опубликовать то, что пора, если сегодня этого ещё не было (так запускает робот)
//   npm run channel                       показать оба поста, ничего не публикуя
//
// Часы — в site.config.mjs → channelPosts. Нужны social.telegramChannel и секрет TELEGRAM_BOT_TOKEN.
import { CAPTION, dueAt, eveningPost, isOut, signOf, visible } from "../src/channel-posts.mjs";
import { loadConfig } from "../src/config.mjs";
import { loadDays, loadHidden, resolveDay } from "../src/data.mjs";
import { telegramPost } from "../src/digest.mjs";
import { addDays, todayIn } from "../src/lib/dates.mjs";
import { telegram } from "../src/lib/telegram.mjs";
import { channelOf, channelPage, pollLang } from "../src/poll-plan.mjs";
import { paths } from "../src/render/context.mjs";

const cfg = loadConfig();
const { site, siteUrl } = cfg;
const lang = pollLang(cfg);
const channel = channelOf(cfg);
const today = todayIn(site.timeZone);
const publish = process.argv.includes("--due");
const done = (text, code = 0) => { console.log(text); process.exit(code); };
// Адрес с меткой времени: иначе сайт может отдать прежнюю копию файла.
const get = (path) => fetch(`${siteUrl}${path}?at=${Date.now()}`, { signal: AbortSignal.timeout(20000) });

const make = {
  async morning() {
    const saved = loadDays(cfg.dataDir)[0];
    if (saved?.date !== addDays(today, -1)) return { why: "итогов вчерашнего дня ещё нет" };
    const day = resolveDay(saved, loadHidden(cfg.dataDir), { page: site.topN, cap: site.maxPerAuthor });
    return { date: saved.date, card: paths.ogDay(lang, saved.date), text: telegramPost({ ...cfg, siteUrl }, day, lang) };
  },
  async evening() {
    const res = await get(paths.data("bot"));
    if (!res.ok) return { why: `сайт ответил ${res.status}` };
    const { at, heat, evening } = await res.json();
    if (!heat || !evening) return { why: "накал сегодня не посчитан" };
    if (Date.now() - Date.parse(at) > 90 * 6e4) return { why: "лента на сайте устарела" };
    return { date: today, card: paths.ogDay(lang, "live"), text: eveningPost({ lang, heat: heat.level, data: evening, sign: signOf("evening", { siteUrl, lang, date: today }) }) };
  },
};

if (!publish) {
  for (const kind of ["morning", "evening"]) { const post = await make[kind](); console.log(`\n── ${kind === "morning" ? "утро" : "вечер"} ──\n${post.why ? `Не выйдет: ${post.why}` : `${post.text}\n\n(видимых знаков: ${visible(post.text)}, картинка: ${post.card})`}`); }
  process.exit(0);
}

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!channel || !site.repo || !token) done("Канал или бот не подключены — посты пропущены.");
const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: site.timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
const kind = dueAt(hour, site.channelPosts);
if (!kind) done("Сейчас посту в канал не время.");
const post = await make[kind]();
if (post.why) done(`Пост пропущен: ${post.why}. Попробуем при следующем обновлении.`);
// Не смогли прочитать канал — не публикуем: лучше позже, чем дважды.
let html;
try { html = await channelPage(cfg); } catch (error) { done(`Пост отложен: канал не читается (${error.message}).`); }
if (isOut(html, signOf(kind, { siteUrl, lang, date: post.date }))) done("Сегодня этот пост уже был.");

const bot = telegram(token);
const common = { chat_id: `@${channel}`, parse_mode: "HTML", disable_notification: true };
const card = await get(post.card).then(async (res) => (res.ok && res.headers.get("content-type")?.startsWith("image/") ? Buffer.from(await res.arrayBuffer()) : null), () => null);
const sent = card && visible(post.text) <= CAPTION
  ? await bot("sendPhoto", { ...common, caption: post.text }, { file: { field: "photo", data: card, type: "image/png", name: `${kind}-${post.date}.png` } })
  : await bot("sendMessage", { ...common, text: post.text });
console.log(`Пост опубликован: https://t.me/${channel}/${sent.message_id}`);
