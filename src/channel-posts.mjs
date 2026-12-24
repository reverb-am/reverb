// Посты проекта в его Telegram-канале: утром — главное за вчера, вечером — накал дня и что злило сильнее всего.
// Оба выходят без звука и по одному в день. Что сегодня уже вышло, узнаём по ссылке внутри поста: она есть только в нём.
import { stageOf } from "./heat.mjs";
import { t } from "./i18n.mjs";
import { formatDay } from "./lib/dates.mjs";
import { decodeEntities } from "./provider/telegram-web.mjs";
import { paths } from "./render/context.mjs";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (url, text) => `<a href="${esc(url)}">${esc(text)}</a>`;
/** Подпись к картинке в Telegram — не длиннее 1024 видимых знаков. */
export const CAPTION = 1024;
export const visible = (text) => decodeEntities(text.replace(/<[^>]+>/g, "")).length;

/** Какой пост пора публиковать в этот час: "morning", "evening" или null. Утренний после полудня уже не нужен. */
export function dueAt(hour, { morning = null, evening = null } = {}) {
  if (evening !== null && hour >= evening) return "evening";
  return morning !== null && hour >= morning && hour < 12 ? "morning" : null;
}

/** Ссылка, по которой узнаём пост: утренний ведёт в итоги дня, вечерний — на шкалу накала с сегодняшней датой. */
const signPath = (kind, { lang, date }) => (kind === "morning" ? paths.day(lang, date) : `${paths.resonance(lang)}#heat-${date}`);
export const signOf = (kind, place) => place.siteUrl + signPath(kind, place);
/** Начало адреса не сравниваем: в день переезда на другой домен пост со старой ссылкой — тот же самый пост. */
export const isOut = (html, kind, place) => decodeEntities(html).includes(`${signPath(kind, place)}"`);

const TITLE = {
  hy: (n, word) => `Օրվա լարվածությունը՝ ${n}/10, ${word}`,
  ru: (n, word) => `Накал дня: ${n}/10, ${word}`,
  en: (n, word) => `The heat of the day: ${n}/10, ${word}`,
};
const ENOUGH_VOTES = 20; // по горстке голосов итог не показываем
const percent = (n) => `${n}%`;

/** Вечерний пост (HTML-разметка Bot API). У каждой строки есть источник: это чужие слова, а не наши. data — раздел evening из data/bot.json сайта. */
export function eveningPost({ lang, sign, heat, data }) {
  const { before, poll } = data;
  const { drivers, quote } = data[lang];
  const scale = "▰".repeat(heat) + "▱".repeat(10 - heat);
  const parts = [`<b>${esc(TITLE[lang](heat, t(lang, `heat${stageOf(heat)}`).toLocaleLowerCase(lang)))}</b>\n${scale}${before ? `\n${esc(t(lang, "heatBefore", { date: formatDay(before.date, lang, { year: false }), n: before.level }))}` : ""}`];
  if (drivers.length) parts.push(`<b>${esc(t(lang, "heatWhy"))}</b>\n${drivers.map((d) => `• ${link(d.url, d.title)} — ${esc(d.source)}`).join("\n")}`);
  if (quote) parts.push(`<b>${esc(t(lang, "resFeatured"))}</b>\n${link(quote.url, lang === "en" ? `“${quote.text}”` : `«${quote.text}»`)}\n${esc(quote.who)}. ${esc(t(lang, "resAsk"))}`);
  if (poll?.votes >= ENOUGH_VOTES) parts.push(`<b>${esc(t(lang, "pollTitle"))}</b>\n${esc(poll.who)}: ${esc(t(lang, "pollYes")).toLocaleLowerCase(lang)} ${percent(poll.yes)}, ${esc(t(lang, "pollNo")).toLocaleLowerCase(lang)} ${percent(poll.no)}`);
  parts.push(link(sign, `${t(lang, "resTitle")} →`));
  return parts.join("\n\n");
}
