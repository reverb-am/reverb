// Готовые тексты утренних постов: для X (до 280 знаков) и Telegram, плюс сводка редактору.
// Главное в них — сами новости, а не названия каналов: ради новостей и открывают.
import { leadOf } from "./data.mjs";
import { ymdIn, formatDay } from "./lib/dates.mjs";
import { formatNumber } from "./lib/numbers.mjs";
import { t } from "./i18n.mjs";
import { paths } from "./render/context.mjs";
import { heatLine } from "./render/heat.mjs";
import { oneLine } from "./text.mjs";
import { nameOf, sourcesCount } from "./ui/story.mjs";

/** Длина по правилам X: ссылка = 23 знака; армянский, кириллица, латиница — по 1. */
export function xLength(text) {
  let n = 0;
  for (const ch of text.replace(/https?:\/\/\S+/g, "x".repeat(23))) {
    const cp = ch.codePointAt(0);
    n += cp <= 0x10ff || (cp >= 0x2000 && cp <= 0x200d) || (cp >= 0x2010 && cp <= 0x201f) || (cp >= 0x2032 && cp <= 0x2037) ? 1 : 2;
  }
  return n;
}

const HEAD = {
  hy: (date) => `Ինչի մասին էր խոսում հայկական համացանցը՝ ${date}`,
  ru: (date) => `О чём говорил армянский интернет ${date}`,
  en: (date) => `What the Armenian internet talked about on ${date}`,
};
export const MORE_LINK = { hy: "Բոլոր թեմաները", ru: "Все сюжеты", en: "All stories" };

export const topStories = (day, lang, n) => day.stories.slice(0, n).map((story) => ({ story, post: leadOf(day, story, lang) }));

/** Пост для X: три главных заголовка и ссылка. Заголовки укорачиваются, пока не поместятся. */
export function xPost(cfg, day, lang) {
  const url = `${cfg.siteUrl}${paths.day(lang, day.date)}`;
  const head = HEAD[lang](formatDay(day.date, lang, { year: false }));
  for (const [count, size] of [[3, 75], [3, 60], [3, 48], [2, 62], [2, 45], [1, 80]]) {
    const lines = topStories(day, lang, count).map(({ post }) => `• ${oneLine(post.text, size)}`);
    const text = `${head}\n\n${lines.join("\n")}\n\n${url}`;
    if (xLength(text) <= 280) return text;
  }
  return `${head}\n\n${url}`;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Пост для Telegram (HTML-разметка Bot API): пять сюжетов со ссылками на их страницы. */
export function telegramPost(cfg, day, lang) {
  const tz = cfg.site.timeZone;
  const lines = topStories(day, lang, 5).map(({ story, post }) => {
    const url = `${cfg.siteUrl}${paths.entry(lang, ymdIn(tz, post.createdAt), post.id)}`;
    return `<a href="${esc(url)}">${esc(oneLine(post.text, 110))}</a>\n${esc(story.sources > 1 ? sourcesCount(lang, story.sources) : nameOf(post.author, lang))}`;
  });
  return `<b>${esc(HEAD[lang](formatDay(day.date, lang, { year: false })))}</b>${heatLine(t, lang, day) ? `\n${esc(heatLine(t, lang, day))}` : ""}\n\n${lines.join("\n\n")}\n\n<a href="${esc(`${cfg.siteUrl}${paths.day(lang, day.date)}`)}">${MORE_LINK[lang]} →</a>`;
}

/** Ссылка, открывающая окно нового поста в X с готовым текстом. */
export const xIntent = (text) => `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;

const PLATFORM_NAMES = { telegram: "Telegram", youtube: "YouTube", web: "сайты" };
/** Строка о том, выдерживают ли источники нашу частоту. */
function updatesLine({ runs, refused }) {
  const list = Object.entries(refused).sort((a, b) => b[1] - a[1]).map(([name, n]) => `${PLATFORM_NAMES[name] || name} — ${n}`);
  return list.length ? `⚠️ Обновлений за сутки: ${runs}. Отказывали: ${list.join(", ")}. Если так каждый день, обновлять сайт нужно реже.` : `Обновлений за сутки: ${runs}, источники не отказывали`;
}

/** Сводка для редактора: что главное, всё ли собралось, на что обратить внимание. */
export function editorSummary(cfg, day) {
  const s = day.stats || {};
  const budget = cfg.sources.budget.monthlyBudgetUsd;
  const warn = [];
  if (s.partial) warn.push("⚠️ Сбор неполный: часть источников не ответила.");
  if (s.failures?.length) warn.push(`ℹ️ Не ответили (${s.failures.length}): ${s.failures.slice(0, 5).map((f) => f.key).join(", ")}${s.failures.length > 5 ? "…" : ""}`);
  if (s.projectedMonthUsd > budget) warn.push(`⚠️ Прогноз расходов $${s.projectedMonthUsd}/мес выше бюджета $${budget}.`);
  return [
    `✅ Итоги за ${formatDay(day.date, "ru")} готовы`, "",
    ...topStories(day, "ru", 3).map(({ story, post }, i) => `${i + 1}. ${oneLine(post.text, 100)} — ${sourcesCount("ru", story.sources)}`), "",
    `Постов: ${formatNumber(s.candidates || 0, "ru")}, сюжетов: ${formatNumber(s.storiesTotal || day.stories.length, "ru")}${s.sources ? `, источников: ${s.sources.ok} из ${s.sources.total}` : ""}${s.estCostUsd ? ` (≈ $${s.estCostUsd.toFixed(2)})` : ""}`,
    ...(s.updates ? [updatesLine(s.updates)] : []),
    ...warn,
  ].join("\n");
}
