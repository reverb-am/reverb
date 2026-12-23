// Выпуск: из собранных постов — сюжеты с местами. Один и тот же код для вчерашнего дня и ленты «сейчас».
import { isAd } from "./ads.mjs";
import { pulseOf } from "./heat.mjs";
import { mood } from "./mood.mjs";
import { RESONANCE, dispute, opinionOf } from "./resonance.mjs";
import { freshness, median, scorePosts, storyScore } from "./scoring.mjs";
import { accountKey } from "./sources.mjs";
import { focusNames, groupStories } from "./stories.mjs";
import { domainOf, tidy } from "./text.mjs";
import { pickTopics, topicScores } from "./topics.mjs";
import { TOPIC_IDS, PLATFORMS } from "./feed.mjs";

const letters = (s) => (s.match(/\p{L}/gu) || []).length;

/** Начало длинного поста: целыми предложениями или словами, без обрыва посередине. */
export function excerpt(text, max) {
  if (text.length <= max * 1.15) return { text, cut: false };
  const head = text.slice(0, max);
  const stop = Math.max(...[...head.matchAll(/[.!?։…](?=\s)|\n/gu)].map((m) => m.index + (m[0] === "\n" ? 0 : 1)), 0);
  const end = stop > max * 0.55 ? stop : head.lastIndexOf(" ");
  return { text: head.slice(0, end > 40 ? end : max).trim(), cut: true };
}

/** Ссылка «на материал» — только на сайт самого издателя: чужие ссылки в подписях бывают рекламой казино. */
const ownSite = (publisher, link) => {
  const host = domainOf(link);
  return [publisher?.site, publisher?.web].filter(Boolean).some((d) => host === d || host.endsWith(`.${d}`));
};

const round = (n, d) => Number(n.toFixed(d));

/** Общий номер переводов одной статьи: у части изданий он одинаков на всех языках сайта (twins в реестре). */
export function twinOf(post, publisher) {
  const link = post.platform === "web" ? post.url : post.link;
  const number = publisher?.twins && link && ownSite(publisher, link) ? link.match(/\/(\d{4,})\/?(?:[?#].*)?$/)?.[1] : null;
  return number ? `${publisher.id}:${number}` : null;
}

/** Голос в «эхе» — издатель из реестра, который себя называет. Незнакомцы и анонимы его не усиливают. */
export const isVoice = (author) => Boolean(author?.org && !author.anonymous);

/**
 * Кто представляет сюжет: пост, который ближе всего к его сути (center) и при этом заметен (base).
 * Издатель, который себя называет, всегда впереди безымянного канала; пересылка — последняя.
 * Фото, внятный объём и короткий заголовок с пояснением дают небольшое преимущество.
 */
export function rankMembers(ids, posts, authors) {
  const stream = /^[^\p{L}]*(?:live|ուղիղ|прям(?:ой|ая) (?:эфир|трансляц)|онлайн)/iu; // «LIVE» зовёт смотреть, но не рассказывает
  const value = (id) => {
    const p = posts[id];
    const a = authors[p.author];
    return (p.forward ? -4 : 0) + (isVoice(a) ? 2 : 0) + 0.45 * p.base + 0.55 * (p.center ?? 1) + (p.media?.length ? 0.12 : 0) + (p.text.length >= 60 ? 0.05 : 0) + (/^.{12,110}\n/u.test(p.text) ? 0.06 : 0) - (stream.test(p.text) ? 0.2 : 0);
  };
  return [...ids].sort((a, b) => value(b) - value(a) || posts[a].createdAt.localeCompare(posts[b].createdAt) || a.localeCompare(b));
}

/**
 * Все производные сведения сюжета из его постов. Используется и после скрытия постов редактором.
 * now — момент обновления ленты «сейчас»; у итогов дня его нет, и возраст сюжета не учитывается.
 */
export function describeStory(story, posts, authors, now = null) {
  const members = rankMembers(story.members.filter((id) => posts[id]), posts, authors);
  if (!members.length || posts[members[0]].forward) return null;
  const lead = posts[members[0]];
  const voices = new Set(members.map((id) => authors[posts[id].author]).filter(isVoice).map((a) => a.org));
  const leadAuthor = authors[lead.author];
  // sources — все, кто написал (это число видит читатель); voices — только голоса, от которых зависит место.
  const sources = new Set(members.map((id) => authors[posts[id].author].org || posts[id].author)).size;
  const others = voices.size - (isVoice(leadAuthor) ? 1 : 0);
  const base = Math.max(...members.filter((id) => !posts[id].forward).map((id) => posts[id].base));
  const byTime = members.filter((id) => isVoice(authors[posts[id].author])).sort((a, b) => posts[a].createdAt.localeCompare(posts[b].createdAt));
  const leads = { any: members[0] };
  for (const lang of ["hy", "ru", "en"]) {
    const own = members.find((id) => posts[id].lang === lang && !posts[id].forward && (isVoice(authors[posts[id].author]) || !isVoice(leadAuthor)));
    if (own) leads[lang] = own;
  }
  // Возраст — по середине обсуждения: если о событии всё ещё пишут, оно не старое.
  const age = now === null ? 0 : (now - median(members.map((id) => Date.parse(posts[id].createdAt)))) / 36e5;
  return { ...story, members, leads, sources, voices: voices.size, others, first: byTime[0] || members[0], score: round(storyScore(base, others, voices.size > 0) * freshness(age), 1) };
}

export function buildEdition({ posts, views, publisherOf, site, rules, date, window, live = false, now = Date.now(), hidden = { tweets: new Set(), authors: new Set() }, keepIds = new Set() }) {
  const dropped = { ads: 0, empty: 0, noMetrics: 0, hidden: 0, stranger: 0 };
  const known = new Map();
  for (const post of posts) {
    const t = Date.parse(post.createdAt);
    if (!(t >= window.start && t < window.end) || post.isReply && !rules.includeReplies) continue;
    const publisher = publisherOf(post);
    if (hidden.tweets.has(post.id) || hidden.authors.has(post.author.handle.toLowerCase())) { dropped.hidden++; continue; }
    if (!publisher && (post.author.followers || 0) < rules.searchMinFollowers) { dropped.stranger++; continue; }
    if (post.metricsKnown === false) { dropped.noMetrics++; continue; }
    if (letters(post.text.replace(/https?:\/\/\S+|[@#]\S+/g, "")) < 18) { dropped.empty++; continue; }
    if (isAd(post)) { dropped.ads++; continue; }
    known.set(post.id, { ...post, publisher, twin: twinOf(post, publisher) });
  }
  const candidates = [...known.values()];
  const own = candidates.filter((p) => !p.isRetweet);
  const usual = new Map([...views].filter(([, v]) => v.length >= 5).map(([key, v]) => [key, median(v)]));
  const scores = scorePosts(own, (p) => usual.get(accountKey(p.platform, p.author.channelId || p.author.handle)) ?? null);

  // Пересылка в другой канал — не новый голос, а повтор чужого поста; в сюжете она остаётся как «эхо».
  const { group, center } = groupStories(candidates);
  const groups = new Map();
  for (const p of candidates) { const g = group.get(p.id); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p.id); }

  const authors = {};
  const compact = {};
  for (const p of candidates) {
    const key = accountKey(p.platform, p.author.channelId || p.author.handle);
    const { channelId, ...author } = p.author;
    authors[key] ||= { ...author, platform: p.platform, org: p.publisher?.id || null, group: p.publisher?.group || null, ...(p.publisher?.anonymous ? { anonymous: true } : {}) };
    const s = scores.get(p.id);
    const clean = tidy(p.text);
    const short = excerpt(clean.text, rules.excerptChars);
    const link = clean.link || p.link || null;
    // Чьё-то высказывание с именем — материал для «Резонанса». Безымянным каналам пересказ чужих слов не доверяем.
    const opinion = isVoice(authors[key]) ? opinionOf(p) : null;
    compact[p.id] = {
      id: p.id, platform: p.platform, url: p.url, text: short.text, ...(short.cut ? { cut: true } : {}), lang: p.lang, createdAt: p.createdAt, author: key,
      metrics: p.metrics, ...(p.reactions?.length ? { reactions: p.reactions } : {}), media: p.media || [],
      ...(link && ownSite(p.publisher, link) ? { link } : {}),
      ...(opinion ? { opinion } : {}), ...(p.quoted ? { quoted: p.quoted } : {}), ...(p.urls?.length ? { urls: p.urls } : {}),
      base: round(s?.base || 0, 3), ...(center.get(p.id) < 0.995 ? { center: round(center.get(p.id), 2) } : {}), ...(s?.lift >= 1.5 ? { lift: round(s.lift, 1) } : {}), ...(p.isRetweet ? { forward: true } : {}),
    };
  }

  const stories = [];
  for (const members of groups.values()) {
    const story = describeStory({ id: members[0], members }, compact, authors, live ? now : null);
    if (!story) continue;
    // Тема сюжета — общее мнение всех его постов: короткий заголовок добирает её у подробных соседей.
    const sum = {};
    for (const id of story.members) {
      const s = topicScores({ ...known.get(id), sourceTopic: known.get(id).publisher?.topic });
      for (const [topic, value] of Object.entries(s)) sum[topic] = (sum[topic] || 0) + value / story.members.length;
    }
    story.topics = pickTopics(sum);
    story.id = story.leads.any;
    stories.push(story);
  }
  // При равном балле (например, у статей без эха) первой идёт более свежая.
  stories.sort((a, b) => b.score - a.score || compact[b.id].createdAt.localeCompare(compact[a.id].createdAt) || a.id.localeCompare(b.id));

  // Храним общий верх и запас на каждую тему, язык и площадку, чтобы фильтры не пустели.
  const keep = new Set(stories.slice(0, rules.keepTop));
  const reserve = (test, limit = rules.keepPerFilter) => { let n = 0; for (const s of stories) { if (n >= limit) break; if (test(s)) { keep.add(s); n++; } } };
  TOPIC_IDS.forEach((topic) => reserve((s) => s.topics.includes(topic)));
  PLATFORMS.forEach((platform) => reserve((s) => s.members.some((id) => compact[id].platform === platform)));
  ["hy", "ru", "en"].forEach((lang) => reserve((s) => s.leads[lang], rules.keepPerLanguage));
  for (const s of stories) if (s.members.some((id) => keepIds.has(id))) keep.add(s);
  // Мнения часто живут в сюжетах из одного поста и в общий верх не попадают — бережём их отдельно.
  const loud = (s) => Math.max(...s.members.map((id) => compact[id]).filter((p) => p.opinion).map((p) => RESONANCE.heat * p.base + RESONANCE.dispute * dispute(mood(p.reactions))));
  stories.filter((s) => s.members.some((id) => compact[id].opinion)).map((s) => [loud(s), s]).sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id)).slice(0, rules.keepOpinions ?? 60).forEach(([, s]) => keep.add(s));
  const kept = stories.filter((s) => keep.has(s));

  // Издатели за весь период, включая посты, которые в ленту не вошли.
  const totals = {};
  for (const p of own) {
    const key = p.publisher?.id;
    if (!key) continue;
    const t = (totals[key] ||= { posts: 0, views: 0, response: 0, first: 0 });
    t.posts++;
    t.views += p.metrics.views || 0;
    t.response += (p.metrics.likes || 0) + 2 * (p.metrics.reposts || 0) + 2 * (p.metrics.quotes || 0) + (p.metrics.replies || 0);
  }
  for (const s of stories) { const a = authors[compact[s.first].author]; if (s.voices >= 3 && isVoice(a) && totals[a.org]) totals[a.org].first++; }

  // «Сейчас обсуждают»: имена, о которых говорят несколько издателей. Сила — независимые голоса, а не число постов.
  const voicesOf = (ids) => new Set([...ids].map((id) => authors[compact[id].author]).filter(isVoice).map((a) => a.org)).size;
  const focus = focusNames(candidates).map((f) => ({ ...f, voices: voicesOf(f.posts) })).filter((f) => f.voices >= 6 && f.posts.size >= 8)
    .sort((a, b) => b.voices * Math.sqrt(b.posts.size) - a.voices * Math.sqrt(a.posts.size)).slice(0, 40);
  for (const s of kept) s.names = focus.filter((f) => s.members.filter((id) => f.posts.has(id)).length >= Math.max(1, s.members.length * 0.4)).map((f) => f.key);

  // Накал считаем по всем постам периода, а не только по тем, что вошли в ленту.
  const pulse = pulseOf(own, Math.max(0, ...stories.map((s) => s.voices)), new Set(candidates.map((p) => p.publisher).filter((p) => p && !p.anonymous).map((p) => p.id)).size);

  const usedPosts = {};
  const usedAuthors = {};
  for (const s of kept) {
    // Картинки Telegram со временем пропадают; картинку с сайта издания бережём про запас (см. media.mjs).
    const spare = s.members.find((id) => compact[id].platform === "web" && compact[id].media.length && !compact[id].forward);
    for (const id of s.members) {
      const { media, ...post } = compact[id];
      // Обложка YouTube вычисляется по номеру видео; остальным постам сюжета хватает первых строк.
      const lead = Object.values(s.leads).includes(id);
      const short = lead ? { text: post.text, cut: post.cut } : excerpt(post.text, 130);
      const picture = (lead || id === spare) && media.length && post.platform !== "youtube";
      usedPosts[id] = { ...post, text: short.text, ...(short.cut || post.cut ? { cut: true } : {}), ...(picture ? { media } : {}) };
      usedAuthors[post.author] = authors[post.author];
    }
  }
  return {
    version: 3, date, ...(live ? { live: true } : {}), generatedAt: new Date(now).toISOString(),
    window: { start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString() },
    stats: { candidates: candidates.length, storiesTotal: stories.length, dropped, ...(pulse ? { pulse } : {}) },
    authors: usedAuthors, posts: usedPosts, totals, focus: focus.map(({ key, forms, posts: ids, voices }) => ({ key, forms, voices, posts: ids.size })),
    stories: kept.map(({ id, members, topics, names: own }) => ({ id, members, topics, names: own })),
  };
}
