// Накал дня: от 1 до 10. Насколько остро читатели отзываются на то, что происходит.
// Складывается из трёх показателей, каждый сравнивается с обычным днём:
//   раздражение   (40%) — доля 👎 🤬 😡 💩 🤮 🤡 🖕 среди всех реакций;
//   активность    (35%) — сколько реакций приходится на тысячу просмотров;
//   сосредоточенность (25%) — какая доля источников пишет об одном, главном событии.
// Обычный день — это 5–6. Чем дальше от обычного, тем труднее сдвинуть шкалу: 1 и 10 — дни исключительные.
// usual и step измерены на 15–21 декабря 2026 года; пересмотреть, когда накопится месяц.
import { MOOD, mood, sameEmoji } from "./mood.mjs";

export const HEAT = [
  { key: "irritation", weight: 0.4, usual: 20, step: 4 },
  { key: "activity", weight: 0.35, usual: 14, step: 3 },
  { key: "focus", weight: 0.25, usual: 27, step: 7 },
];

/** Показатели выпуска. posts — все посты периода, topVoices — голосов у главного события, voices — всего издателей. */
export function pulseOf(posts, topVoices, voices) {
  let all = 0;
  let bad = 0;
  let views = 0;
  for (const p of posts) {
    // Реакции с разными значками показывает только Telegram; канал с выключенными реакциями ничего не говорит.
    if (p.platform !== "telegram" || p.isRetweet || p.metrics.likes == null || !(p.metrics.views > 0)) continue;
    views += p.metrics.views;
    for (const [emoji, n] of p.reactions || []) { all += n; if (MOOD.get(sameEmoji(emoji)) === "against") bad += n; }
  }
  if (all < 500 || voices < 20) return null; // по горстке реакций о настроении не судят
  const round = (n) => Math.round(n * 10) / 10;
  return { irritation: round((100 * bad) / all), activity: round((1000 * all) / views), focus: round((100 * topVoices) / voices), reactions: all };
}

/** Показатели → { level: 1…10, exact, parts: [{ key, value, usual, share }] } или null. */
export function heatOf(pulse) {
  if (!pulse) return null;
  const parts = HEAT.map(({ key, weight, usual, step }) => ({ key, weight, usual, value: pulse[key], share: 1 / (1 + Math.exp(-(pulse[key] - usual) / step)) }));
  const exact = 1 + 9 * parts.reduce((sum, p) => sum + p.weight * p.share, 0);
  return { level: Math.round(exact), exact, parts };
}

/** Ступень шкалы для подписи и цвета: 0 тихо, 1 спокойно, 2 оживлённо, 3 горячо, 4 кипит. */
export const stageOf = (level) => Math.min(4, Math.floor((level - 1) / 2));

/** Какие события сильнее всего раздражают: сюжеты с наибольшим числом неодобрительных и гневных реакций. */
export function heatDrivers(day, limit = 3) {
  const anger = (p) => (p.reactions || []).reduce((sum, [e, n]) => sum + (["🤬", "😡"].includes(sameEmoji(e)) ? n : 0), 0);
  return day.stories.map((story) => ({ story, bad: story.members.reduce((sum, id) => { const p = day.posts[id]; return p.author.anonymous ? sum : sum + mood(p.reactions).no + anger(p); }, 0) }))
    .filter((d) => d.bad >= 20).sort((a, b) => b.bad - a.bad || a.story.id.localeCompare(b.story.id)).slice(0, limit);
}
