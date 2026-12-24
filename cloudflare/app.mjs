// Бот reverb и часы проекта на Cloudflare Workers.
//   • Telegram присылает сюда сообщения — бот отвечает сразу. Правила и тексты — в src/bot.mjs и src/bot-text.mjs.
//   • По часам отсюда запускается робот на GitHub: его собственное расписание срабатывает ненадёжно.
// Сообщения людей здесь не сохраняются и не пишутся в журнал. Решения редактора записывает робот на GitHub.
//
// Секреты: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, WEBHOOK_SECRET, GITHUB_TOKEN (право только запускать робота).
import site from "../site.config.mjs";
import sourceConfig from "../sources.config.mjs";
import { siteAddress } from "../src/address.mjs";
import { createBot } from "../src/bot.mjs";
import { applyDecisions } from "../src/decisions.mjs";
import { TelegramError, telegram } from "../src/lib/telegram.mjs";
import { expandSources } from "../src/sources.mjs";

const sources = expandSources(sourceConfig);
const siteUrl = siteAddress(site);
const MINUTE = 6e4;

// Память живёт, пока Cloudflare держит программу запущенной: это удобство, а не хранилище.
const people = new Map();
let recent = []; // решения, которые робот ещё записывает
const cached = { blocked: { at: 0, value: [] }, snapshot: { at: 0, value: null } };
export const forget = () => { people.clear(); recent = []; for (const c of Object.values(cached)) c.at = 0; };

function github(env, path, options = {}) {
  return fetch(`https://api.github.com/repos/${site.repo}/${path}`, {
    ...options, signal: AbortSignal.timeout(15000),
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "reverb-bot", ...options.headers },
  });
}
async function run(env, workflow, inputs) {
  const res = await github(env, `actions/workflows/${workflow}/dispatches`, { method: "POST", body: JSON.stringify({ ref: "main", inputs }) });
  if (!res.ok) throw new Error(`GitHub ответил ${res.status}`);
  return res;
}
async function fileOf(env, name, fallback) {
  const res = await github(env, `contents/data/${name}?ref=main`, { headers: { accept: "application/vnd.github.raw+json" } });
  if (res.status === 404) return fallback;
  if (!res.ok) throw new Error(`GitHub ответил ${res.status}`);
  return res.json();
}
/** Прочитанное храним недолго. Не прочиталось — остаётся прежнее. */
async function keep(slot, minutes, read) {
  if (Date.now() - slot.at < minutes * MINUTE) return slot.value;
  try { slot.value = await read(); slot.at = Date.now(); } catch { /* остаётся прежнее */ }
  return slot.value;
}
const snapshot = () => keep(cached.snapshot, 2, async () => { const res = await fetch(`${siteUrl}/data/bot.json`, { signal: AbortSignal.timeout(10000) }); if (!res.ok) throw new Error(String(res.status)); return res.json(); });
const YEREVAN = 4 * 36e5; // UTC+4 круглый год
const day = () => new Date(Date.now() + YEREVAN).toISOString().slice(0, 10);

async function onUpdate(update, env) {
  const api = telegram(env.TELEGRAM_BOT_TOKEN);
  const isOwner = String((update.callback_query || update.message)?.from?.id) === String(env.TELEGRAM_CHAT_ID);
  const lists = isOwner ? await fileOf(env, "hidden.json", {}).catch(() => ({})) : {};
  const blocked = await keep(cached.blocked, 5, async () => (await fileOf(env, "blocked.json", { people: [] })).people);
  const store = { hidden: { tweets: [...(lists.tweets || [])], authors: [...(lists.authors || [])], polls: [...(lists.polls || [])] }, blocked: new Set(blocked), log: [] };
  recent = recent.filter((d) => Date.now() - d.at < 10 * MINUTE);
  applyDecisions(store, recent);
  const bot = createBot({
    site, siteUrl, sources, owner: env.TELEGRAM_CHAT_ID, token: env.TELEGRAM_BOT_TOKEN, api, store, snapshot, people, instant: true, today: day,
    async nextPoll(hidden) {
      const polls = (await snapshot())?.polls;
      if (!polls || polls.last === day()) return null;
      const next = polls.next.find((p) => !hidden.polls.includes(p.id) && !hidden.tweets.includes(p.id));
      return next ? { question: next.question, post: { id: next.id } } : null;
    },
    async dropPoll(id) {
      const poll = (await snapshot())?.polls?.voted.find((p) => p.post === id);
      if (!poll) return null;
      const deleted = await api("deleteMessage", { chat_id: `@${site.social.telegramChannel}`, message_id: poll.id }).then(() => true, () => false);
      return { url: poll.url, deleted };
    },
  });
  try { await bot.handle(update); } finally {
    if (store.log.length) {
      recent.push(...store.log.map((d) => ({ ...d, at: Date.now() })));
      await run(env, "bot.yml", { decisions: JSON.stringify(store.log) }).catch((error) => api("sendMessage", { chat_id: env.TELEGRAM_CHAT_ID, text: `⚠️ Решение не сохранилось: ${error.message}. Проверьте ключ GitHub: npm run cloudflare` }));
    }
  }
}

const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0; };

// ── часы ──
// Cloudflare будит программу в :10 и :40 каждого часа. Остальное решает время в Ереване:
//   08:10          итоги вчерашнего дня и сводка редактору
//   09:10 … 20:40  лента каждые полчаса
//   21:10 … 00:10  раз в час
//   02:10 … 06:10  раз в два часа
/** Что запускать в этот момент: "daily", "live" или null — ничего, только проверить предыдущий запуск. */
export function plan(ms) {
  const at = new Date(ms + YEREVAN);
  const hour = at.getUTCHours();
  if (at.getUTCMinutes() >= 30) return hour >= 9 && hour <= 20 ? "live" : null;
  if (hour === 8) return "daily";
  return hour > 8 || hour % 2 === 0 ? "live" : null;
}
export const DAILY_TITLE = "Итоги дня"; // так робот подписывает запуск с итогами: .github/workflows/daily.yml → run-name
const inputsFor = (daily) => (daily ? {} : { live: "true" });
const tell = (env, text) => telegram(env.TELEGRAM_BOT_TOKEN)("sendMessage", { chat_id: env.TELEGRAM_CHAT_ID, text }).catch(() => {});

async function start(env, daily) {
  try {
    const res = await run(env, "daily.yml", inputsFor(daily));
    const until = Date.parse((res.headers.get("github-authentication-token-expiration") || "").replace(" UTC", "Z").replace(" ", "T"));
    const days = Math.ceil((until - Date.now()) / 864e5);
    if (daily && days <= 14) await tell(env, `🔑 Ключ GitHub для запуска робота перестанет работать через ${days} дн. Новый ключ: npm run cloudflare`);
  } catch (error) { await tell(env, `⚠️ Не удалось запустить обновление сайта: ${error.message}. Если повторится, обновите ключ: npm run cloudflare`); }
}
/**
 * Через полчаса смотрим, обновился ли сайт. Нет — запускаем ещё раз. Если не удались и вторые итоги дня, сообщит сам
 * робот. Днём проверка не нужна: через полчаса и так следующее обновление.
 */
async function check(env, daily, now) {
  const since = new Date(now - 32 * MINUTE).toISOString().replace(/\.\d+Z$/, "Z");
  try {
    const res = await github(env, `actions/workflows/daily.yml/runs?per_page=10&created=${encodeURIComponent(`>=${since}`)}`);
    if (!res.ok) throw new Error(`GitHub ответил ${res.status}`);
    const fine = (await res.json()).workflow_runs.some((r) => (!daily || r.display_title === DAILY_TITLE) && (r.status !== "completed" || r.conclusion === "success"));
    if (!fine) await start(env, daily);
  } catch (error) { await tell(env, `⚠️ Не удалось проверить обновление сайта: ${error.message}`); }
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/telegram") return new Response("Not found", { status: 404 });
    if (!same(request.headers.get("x-telegram-bot-api-secret-token"), env.WEBHOOK_SECRET)) return new Response("Forbidden", { status: 403 });
    try { await onUpdate(await request.json(), env); } catch (error) {
      // Связь пропала — Telegram пришлёт сообщение ещё раз. Остальное повторять бесполезно: предупреждаем редактора.
      if (error instanceof TelegramError && (error.code === 0 || error.code === 429 || error.code >= 500)) return new Response("Retry", { status: 503 });
      await tell(env, "⚠️ Одно обращение не удалось обработать.");
    }
    return new Response("ok");
  },
  async scheduled({ scheduledTime }, env) {
    const now = plan(scheduledTime);
    if (now) return start(env, now === "daily");
    const before = plan(scheduledTime - 30 * MINUTE);
    if (before) return check(env, before === "daily", scheduledTime);
  },
};
