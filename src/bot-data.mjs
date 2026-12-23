// Выжимка сайта для бота и вечернего поста в канале: /data/bot.json. Они читают её вместо тяжёлых файлов ленты.
import { leadOf } from "./data.mjs";
import { heatDrivers, heatOf, stageOf } from "./heat.mjs";
import { said, speaker, versionOf } from "./render/resonance.mjs";
import { resonance } from "./resonance.mjs";
import { oneLine } from "./text.mjs";
import { nameOf, sourcesCount } from "./ui/story.mjs";

/** pageOf(lang, post) — адрес страницы поста на сайте или "". evening — { before, poll, quoteOf(lang) } для вечернего поста. */
export function botData({ day, languages, pageOf, polls, evening }) {
  const heat = heatOf(day.stats?.pulse);
  const opinions = resonance(day);
  const contested = [...opinions.filter((o) => o.kind !== "said"), ...opinions.filter((o) => o.kind === "said")].slice(0, 6);
  const urlOf = (lang, p) => pageOf(lang, p) || p.url;
  const each = (make) => Object.fromEntries(languages.map((lang) => [lang, make(lang)]));
  return {
    at: day.generatedAt,
    heat: heat && { level: heat.level, stage: stageOf(heat.level) },
    top: each((lang) => day.stories.slice(0, 5).map((s) => { const p = leadOf(day, s, lang); return { title: oneLine(p.text, 110), url: pageOf(lang, p) || p.url, sources: sourcesCount(lang, s.sources) }; })),
    opinions: each((lang) => contested.map((o) => { const p = versionOf(o, lang); return { who: speaker(o, lang), quote: said(p, p.lang), url: pageOf(lang, p) || p.url }; })),
    polls,
    evening: {
      before: evening.before, poll: evening.poll,
      ...each((lang) => {
        const post = evening.quoteOf(lang);
        return { drivers: heatDrivers(day).map(({ story }) => { const p = leadOf(day, story, lang); return { title: oneLine(p.text, 100), source: nameOf(p.author, lang), url: urlOf(lang, p) }; }), quote: post && { who: post.opinion.who, text: post.opinion.quote, url: urlOf(lang, post) } };
      }),
    },
    state: { ok: day.stats?.sources?.ok || 0, total: day.stats?.sources?.total || 0, failed: (day.stats?.failures || []).map((f) => f.key) },
  };
}
