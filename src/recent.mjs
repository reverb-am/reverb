// Память сборщика. Ленты YouTube и сайтов показывают только последние записи: у активной редакции утренние
// новости к вечеру из неё уже вытеснены. Поэтому прочитанное помним двое суток (data/recent.json) и
// возвращаем в выпуск. Удалённое издателем не возвращаем: если лента охватывает то время, а записи в ней
// больше нет, значит, её убрали.
import { join } from "node:path";
import { readJson, writeJson } from "./day-store.mjs";
import { accountKey } from "./sources.mjs";

const PLATFORMS = new Set(["youtube", "web"]);
const KEEP = 48 * 36e5;
const NEW = 50 * 6e4; // сюжет вошёл в начало ленты с этим или предыдущим получасовым обновлением — он новый
const FRESH = 6 * 36e5; // источник, который отвечал не раньше шести часов назад, памятью покрыт
const file = (dataDir) => join(dataDir, "recent.json");
const keyOf = (post) => accountKey(post.platform, post.author.channelId || post.author.handle);

export function loadRecent(dataDir) {
  const saved = readJson(file(dataDir), null);
  return { posts: Array.isArray(saved?.posts) ? saved.posts : [], seen: saved?.seen || {}, runs: saved?.runs || [], top: saved?.top || null };
}

/**
 * Журнал начала ленты: когда пост впервые там оказался. Сюжет от обновления к обновлению обрастает постами,
 * поэтому узнаём его по общим постам. → { top, fresh }: новый журнал и номера сюжетов, вошедших недавно.
 * Пока сами наблюдаем меньше часа, новым не называем ничего.
 */
export function noteTop(known, stories, now = Date.now()) {
  const since = known?.since ?? now;
  const seen = Object.fromEntries(Object.entries(known?.seen || {}).filter(([, at]) => at >= now - KEEP));
  const fresh = new Set();
  for (const story of stories) {
    const at = Math.min(now, ...story.members.map((id) => seen[id] ?? now));
    for (const id of story.members) seen[id] = at;
    if (at > now - NEW && since <= now - NEW) fresh.add(story.id);
  }
  return { top: { since, seen }, fresh };
}

/**
 * Журнал обновлений за двое суток: у какой площадки не ответила хотя бы пятая часть источников. По нему видно,
 * не слишком ли часто мы спрашиваем (частоту задаёт cloudflare/app.mjs → plan).
 */
export function noteRun(runs, report, now = Date.now()) {
  const sum = {};
  for (const { key, ok } of report) { const one = (sum[key.split(":")[0]] ||= { all: 0, failed: 0 }); one.all++; if (!ok) one.failed++; }
  const refused = Object.keys(sum).filter((name) => sum[name].failed >= sum[name].all * 0.2);
  return [...runs.filter((r) => r.at >= now - KEEP), { at: now, refused }];
}
/** Сколько обновлений было за сутки и в скольких из них отказывала каждая площадка. */
export function refusals(runs, now = Date.now()) {
  const last = runs.filter((r) => r.at > now - 23.5 * 36e5); // вчерашний утренний запуск — уже прошлые сутки
  const refused = {};
  for (const r of last) for (const name of r.refused) refused[name] = (refused[name] || 0) + 1;
  return { runs: last.length, refused };
}

/**
 * fresh — посты этого сбора; report — ответы источников: { key, ok, since } (since — самая старая запись, которую
 * лента сейчас показывает); remembered — что помнили раньше: { posts, seen: { источник: когда отвечал } }.
 * → { posts, returned, memory, covered } (covered — молчащие источники, чьи свежие записи мы помним)
 */
export function recall({ fresh, report, remembered, publisherOf, now = Date.now() }) {
  const have = new Set(fresh.map((p) => p.id));
  const answers = new Map(report.map((r) => [r.key, r]));
  const seen = Object.fromEntries(Object.entries(remembered.seen).filter(([, at]) => at >= now - KEEP));
  const covered = new Set(report.filter((r) => !r.ok && PLATFORMS.has(r.key.split(":")[0]) && seen[r.key] >= now - FRESH).map((r) => r.key));
  for (const r of report) if (r.ok) seen[r.key] = now;
  const returned = remembered.posts.filter((p) => {
    const at = Date.parse(p.createdAt);
    if (have.has(p.id) || !PLATFORMS.has(p.platform) || !(at >= now - KEEP) || !publisherOf(p)) return false;
    const answer = answers.get(keyOf(p));
    return !(answer?.ok && answer.since != null && at >= answer.since);
  });
  const posts = [...fresh, ...returned];
  return { posts, returned: returned.length, covered, memory: { posts: posts.filter((p) => PLATFORMS.has(p.platform) && Date.parse(p.createdAt) >= now - KEEP), seen } };
}

export const saveRecent = (dataDir, memory, now = Date.now()) => writeJson(file(dataDir), { at: new Date(now).toISOString(), ...memory });
