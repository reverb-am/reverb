// Чтение сохранённых выпусков: проверка, редакторские скрытия, места, авторы дня и голоса недели.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "./day-store.mjs";
import { describeStory } from "./edition.mjs";
import { arrange } from "./feed.mjs";
import { addDays, isYmd } from "./lib/dates.mjs";
import { hasDurable, livePictures } from "./media.mjs";

function check(day, file) {
  if (!day || day.version !== 3 || !isYmd(day.date) || !Array.isArray(day.stories) || !day.posts || !day.authors) throw new Error(`Повреждён выпуск: ${file}`);
  for (const s of day.stories) {
    if (!s?.id || !Array.isArray(s.members) || !s.members.length || !Array.isArray(s.topics)) throw new Error(`Повреждён сюжет: ${file}`);
    for (const id of s.members) if (!day.posts[id]?.url || !Number.isFinite(day.posts[id].base) || !day.authors[day.posts[id].author]?.handle) throw new Error(`Повреждён пост ${id}: ${file}`);
  }
  return day;
}

/** Все дни, от новых к старым. */
export function loadDays(dataDir) {
  const dir = join(dataDir, "days");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => {
    const file = join(dir, f);
    const day = check(readJson(file, null), file);
    if (`${day.date}.json` !== f) throw new Error(`Повреждён выпуск: ${file} — дата внутри не совпадает с именем`);
    return day;
  }).sort((a, b) => b.date.localeCompare(a.date));
}

export function loadLive(dataDir) {
  const file = join(dataDir, "live.json");
  const day = readJson(file, null);
  return day && check(day, file);
}

export function loadHidden(dataDir) {
  const h = readJson(join(dataDir, "hidden.json"), {});
  if (!h || typeof h !== "object" || Array.isArray(h) ||
      [h.tweets, h.authors, h.polls].some((v) => v !== undefined && (!Array.isArray(v) || v.some((x) => !["string", "number"].includes(typeof x))))) {
    throw new Error(`Повреждён список скрытий: ${join(dataDir, "hidden.json")}`);
  }
  return { tweets: new Set((h.tweets || []).map(String)), authors: new Set((h.authors || []).map((a) => String(a).replace(/^@/, "").toLowerCase())), polls: new Set((h.polls || []).map(String)) };
}

export const loadAccountsReport = (dataDir) => readJson(join(dataDir, "accounts-report.json"), null);

/**
 * Выпуск, готовый к показу: убраны скрытые посты, ведущие и «эхо» пересчитаны, расставлены места.
 * Правка hidden.json действует сразу на все дни — архив не нужно собирать заново.
 * media — свежие адреса картинок Telegram (data/media.json); без них картинки остаются как сохранены.
 */
export function resolveDay(day, hidden, { page = 25, cap = 2, focusCap = 3, profiles = {}, publishers = [], media = null, now: today = Date.now() } = {}) {
  const visible = (p) => {
    const a = day.authors[p.author];
    return !media?.[p.id]?.gone && !hidden.tweets.has(p.id) && !hidden.authors.has(a.handle.toLowerCase()) && !(a.org && hidden.authors.has(a.org));
  };
  const raw = Object.fromEntries(Object.entries(day.posts).filter(([, p]) => visible(p)));
  const now = day.live ? Date.parse(day.generatedAt) : null;
  const described = day.stories.map((s) => describeStory(s, raw, day.authors, now)).filter(Boolean)
    .sort((a, b) => b.score - a.score || raw[b.leads.any].createdAt.localeCompare(raw[a.leads.any].createdAt) || a.id.localeCompare(b.id));
  // Главное имя сюжета — самое громкое за день из тех, что в нём звучат.
  const order = new Map((day.focus || []).map((f, i) => [f.key, i]));
  const main = (s) => [...(s.names || [])].filter((n) => order.has(n)).sort((a, b) => order.get(a) - order.get(b))[0] || null;
  const stories = arrange(described.map((s) => ({ ...s, focus: main(s) })), {
    org: (s) => day.authors[raw[s.leads.any].author].org || raw[s.leads.any].author, focus: (s) => s.focus, page, cap, focusCap,
  }).map((s, i) => ({ ...s, rank: i + 1 }));
  // Адреса картинок профилей со временем меняются — берём самый свежий известный.
  // Названия на языке читателя берём из реестра: исправленное там действует сразу на весь архив.
  const names = new Map(publishers.map((p) => [p.id, { ...(p.ru ? { ru: p.ru } : {}), ...(p.en ? { en: p.en } : {}) }]));
  const authors = Object.fromEntries(Object.entries(day.authors).map(([key, a]) => [key, { ...a, ...names.get(a.org), key, avatar: profiles[key]?.avatar || a.avatar || null }]));
  const posts = {};
  for (const s of stories) for (const id of s.members) {
    const p = raw[id];
    const pictures = p.media || (p.platform === "youtube" ? [{ type: "video", url: `https://i.ytimg.com/vi/${id.slice(3)}/hqdefault.jpg`, width: 480, height: 270 }] : []);
    posts[id] = { ...p, media: media ? livePictures(pictures, media[id], Date.parse(day.generatedAt), today) : pictures, author: authors[p.author] };
  }
  // Запасная картинка: другой источник того же сюжета, чья картинка не пропадёт. Её подписываем.
  if (media && !day.live) for (const s of stories) { const spare = s.members.find((id) => !posts[id].forward && hasDurable(posts[id])); if (spare) s.picture = spare; }
  return { ...day, authors, posts, stories };
}

/** Ведущий пост сюжета для языка читателя: та же новость, но на понятном ему языке, если такой пост есть. */
export const leadOf = (day, story, lang) => day.posts[story.leads[lang] || story.leads.any];
export const storyByPost = (day, id) => day.stories.find((s) => s.members.includes(id)) || null;

const accountOf = (day, org) => Object.values(day.authors).filter((a) => a.org === org).sort((a, b) => (b.followers || 0) - (a.followers || 0))[0];
const rankTotals = (day, field, limit) => Object.entries(day.totals || {})
  .filter(([, t]) => t[field] > 0).map(([org, t]) => ({ org, author: accountOf(day, org), ...t })).filter((e) => e.author)
  .sort((a, b) => b[field] - a[field] || a.org.localeCompare(b.org)).slice(0, limit);

/** Издатели дня: сколько реакций собрали все их посты за период. */
export const dailyAuthors = (day, limit = 10) => rankTotals(day, "response", limit);

/** Кто раньше других рассказал о событиях, которые подхватили хотя бы три издателя. */
export const firstVoices = (day, limit = 5) => rankTotals(day, "first", limit);

/** Голоса периода: кто из издателей чаще вёл сюжеты верхней страницы. */
export function computeVoices(days, endDate, span, { limit = 15, top = 25 } = {}) {
  const dates = Array.from({ length: span }, (_, i) => addDays(endDate, -(span - 1 - i)));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const acc = new Map();
  dates.forEach((date, i) => {
    const day = byDate.get(date);
    if (!day) return;
    for (const s of day.stories.slice(0, top)) {
      const a = day.posts[s.leads.any].author;
      const key = a.org || a.key;
      if (!acc.has(key)) acc.set(key, { key, author: a, presence: dates.map(() => 0), entries: 0, bestRank: Infinity, firsts: 0 });
      const v = acc.get(key);
      v.presence[i] = 1;
      v.entries++;
      v.bestRank = Math.min(v.bestRank, s.rank);
      v.author = a;
    }
    for (const [org, t] of Object.entries(day.totals || {})) if (acc.has(org)) acc.get(org).firsts += t.first;
  });
  const voices = [...acc.values()].map((v) => ({ ...v, days: v.presence.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.days - a.days || b.entries - a.entries || a.bestRank - b.bestRank).slice(0, limit);
  return { dates, voices, known: dates.filter((d) => byDate.has(d)).length };
}
