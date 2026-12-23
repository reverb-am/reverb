// Выжимка сайта для бота: /data/bot.json. Бот читает её вместо тяжёлых файлов ленты.
import { leadOf } from "./data.mjs";
import { heatOf, stageOf } from "./heat.mjs";
import { said, speaker, versionOf } from "./render/resonance.mjs";
import { resonance } from "./resonance.mjs";
import { oneLine } from "./text.mjs";
import { sourcesCount } from "./ui/story.mjs";

/** pageOf(lang, post) — адрес страницы поста на сайте или "". */
export function botData({ day, languages, pageOf, polls }) {
  const heat = heatOf(day.stats?.pulse);
  const opinions = resonance(day);
  const contested = [...opinions.filter((o) => o.kind !== "said"), ...opinions.filter((o) => o.kind === "said")].slice(0, 6);
  const each = (make) => Object.fromEntries(languages.map((lang) => [lang, make(lang)]));
  return {
    at: day.generatedAt,
    heat: heat && { level: heat.level, stage: stageOf(heat.level) },
    top: each((lang) => day.stories.slice(0, 5).map((s) => { const p = leadOf(day, s, lang); return { title: oneLine(p.text, 110), url: pageOf(lang, p) || p.url, sources: sourcesCount(lang, s.sources) }; })),
    opinions: each((lang) => contested.map((o) => { const p = versionOf(o, lang); return { who: speaker(o, lang), quote: said(p, p.lang), url: pageOf(lang, p) || p.url }; })),
    polls,
    state: { ok: day.stats?.sources?.ok || 0, total: day.stats?.sources?.total || 0, failed: (day.stats?.failures || []).map((f) => f.key) },
  };
}
