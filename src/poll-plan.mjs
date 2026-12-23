// Какой опрос выйдет следующим. Одно правило для публикации (scripts/poll.mjs) и для бота редактора (scripts/bot.mjs).
import { loadDays, loadHidden, resolveDay } from "./data.mjs";
import { todayIn } from "./lib/dates.mjs";
import { USER_AGENT, fetchText } from "./lib/pool.mjs";
import { POLL, parsePolls, pickPoll } from "./polls.mjs";
import { resonance } from "./resonance.mjs";

export const channelOf = (cfg) => cfg.site.social.telegramChannel.replace(/^@/, "");
export const pollLang = (cfg) => (POLL[process.env.TELEGRAM_LANG] ? process.env.TELEGRAM_LANG : cfg.site.defaultLanguage);

/** Открытая страница канала. Без неё не узнать ни итогов опроса, ни того, что сегодня уже выходило. */
export async function channelPage(cfg) {
  const channel = channelOf(cfg);
  const html = await fetchText(`https://t.me/s/${channel}`, { headers: { "user-agent": cfg.sources.providers.userAgent || USER_AGENT, "accept-language": "en" }, redirect: "manual", retryAlso: [302] });
  if (!/tgme_widget_message_wrap/.test(html)) throw new Error("на странице канала нет сообщений");
  return html;
}
export const readChannel = async (cfg) => parsePolls(await channelPage(cfg), channelOf(cfg));

/** { choice, day, opinions } или { why }. */
export function planPoll(cfg, { polls, hidden = loadHidden(cfg.dataDir), lang = pollLang(cfg) }) {
  const { site } = cfg;
  const saved = loadDays(cfg.dataDir)[0];
  const age = saved ? (Date.parse(todayIn(site.timeZone)) - Date.parse(saved.date)) / 864e5 : Infinity;
  if (age > 2) return { why: "Свежих итогов дня нет" };
  const day = resolveDay(saved, hidden, { page: site.topN, cap: site.maxPerAuthor });
  const opinions = resonance(day);
  const choice = pickPoll(opinions, lang, polls, hidden.polls);
  return choice ? { choice, day, opinions } : { why: "Подходящего мнения сегодня нет" };
}
