// Лента в браузере и при сборке: упаковка выпуска в компактный JSON, фильтры и выбор ведущего поста.
import { arrange } from "../feed.mjs";

const POST = ["platform", "url", "text", "cut", "lang", "createdAt", "metrics", "reactions", "media", "base", "lift", "link", "forward"];

/** Выпуск → JSON для браузера: авторы отдельно, без повторов и без пустых полей. */
export function packDay(day) {
  const keys = Object.keys(day.authors).filter((k) => Object.values(day.posts).some((p) => p.author.key === k));
  const index = new Map(keys.map((k, i) => [k, i]));
  const author = ({ key, handle, name, ru, en, avatar, url, platform, org, group, anonymous }) => ({ key, handle, name, ...(ru ? { ru } : {}), ...(en ? { en } : {}), avatar, url, platform, org, group, ...(anonymous ? { anonymous } : {}) });
  const posts = Object.fromEntries(Object.entries(day.posts).map(([id, p]) => {
    const out = { a: index.get(p.author.key) };
    for (const f of POST) if (p[f] != null && p[f] !== false && !(Array.isArray(p[f]) && !p[f].length)) out[f] = p[f];
    out.metrics = Object.fromEntries(Object.entries(p.metrics).filter(([, v]) => v != null));
    return [id, out];
  }));
  return { version: 4, date: day.date, live: Boolean(day.live), generatedAt: day.generatedAt, authors: keys.map((k) => author(day.authors[k])), posts,
    stories: day.stories.map(({ id, members, topics, names, leads, first, score, focus, picture, isNew }) => ({ id, members, topics, names, leads, first, score, focus, ...(picture ? { picture } : {}), ...(isNew ? { isNew } : {}) })), focus: day.focus };
}

export function unpackDay(data) {
  if (data?.version !== 4 || !Array.isArray(data.stories) || !data.posts || !Array.isArray(data.authors)) throw new Error("Invalid feed");
  const posts = Object.fromEntries(Object.entries(data.posts).map(([id, p]) => [id, { media: [], reactions: [], ...p, id, author: data.authors[p.a] }]));
  return { ...data, posts };
}

const has = (list, value) => !list.length || list.includes(value);

/**
 * Сюжеты по фильтрам читателя. Сюжет подходит, если подходит хотя бы один его пост;
 * представляет его тогда именно этот пост, а не чужой языку или площадке читателя.
 */
export function selectStories(day, filters, lang, { page = 25, cap = 2 } = {}) {
  const query = filters.query.toLocaleLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  const narrow = filters.platforms.length || filters.language || filters.source || words.length;
  const fits = (p) => has(filters.platforms, p.platform) && (!filters.language || p.lang === filters.language) && (!filters.source || p.author.org === filters.source)
    && words.every((w) => `${p.text} ${p.author.name} ${p.author.ru || ""} ${p.author.en || ""} ${p.author.handle}`.toLocaleLowerCase().includes(w));
  const found = [];
  for (const story of day.stories) {
    if (filters.topics.length && !filters.topics.some((t) => story.topics.includes(t))) continue;
    if (filters.name && !story.names?.includes(filters.name)) continue;
    let lead = day.posts[story.leads[lang] || story.leads.any];
    if (narrow && !fits(lead)) {
      const id = story.members.find((m) => !day.posts[m].forward && day.posts[m].lang === lang && fits(day.posts[m])) || story.members.find((m) => !day.posts[m].forward && fits(day.posts[m]));
      if (!id) continue;
      lead = day.posts[id];
    }
    found.push({ story, lead });
  }
  if (filters.sort === "latest") return found.sort((a, b) => b.lead.createdAt.localeCompare(a.lead.createdAt) || a.story.id.localeCompare(b.story.id));
  return arrange(found, { org: ({ lead }) => lead.author.org || lead.author.key, focus: ({ story }) => (filters.name ? null : story.focus), page, cap: filters.source ? Infinity : cap });
}
