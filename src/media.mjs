// Картинки Telegram. Адрес картинки живёт около суток, потом сервер отвечает 404, а страница канала выдаёт
// новый. Поэтому робот проверяет картинки последних дней архива и берёт свежие адреса (data/media.json).
// Сам выпуск дня при этом не меняется. В днях старше недели мёртвая картинка не показывается:
// её место занимает картинка другого источника того же сюжета — с подписью, чья она.
import { join } from "node:path";
import { readJson, writeJson } from "./day-store.mjs";
import { pool } from "./lib/pool.mjs";

/** Сколько последних дней архива держим с картинками Telegram. */
export const MEDIA_DAYS = 7;
const LIFE = 30 * 36e5;
const TRUST = 110 * 6e4; // проверяли меньше двух часов назад — верим и лишний раз Telegram не спрашиваем
const CDN = /^https:\/\/cdn\d*\.(?:telesco\.pe|cdn-telegram\.org)\//;
const file = (dataDir) => join(dataDir, "media.json");

export const loadMedia = (dataDir) => readJson(file(dataDir), {});
export const saveMedia = (dataDir, known) => writeJson(file(dataDir), known);

/** Картинки поста, которые ещё можно показать. issued — когда был прочитан исходный адрес. */
export function livePictures(list, fresh, issued, now) {
  const read = Math.max(issued, fresh?.at || 0);
  return list.map((m, i) => (fresh?.urls?.[i] ? { ...m, url: fresh.urls[i] } : m)).filter((m) => !CDN.test(m.url) || now - read < LIFE);
}

/** Есть ли у поста картинка, адрес которой не портится (сайт издания, YouTube). */
export const hasDurable = (post) => Boolean(post?.media?.some((m) => !CDN.test(m.url)));

async function reachable(url) {
  try { return (await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) })).status !== 404; } catch { return true; }
}

/**
 * posts — посты Telegram, которые видны читателю; known — прежний data/media.json.
 * → { known, checked, renewed, gone }: новые адреса и посты, которых в канале больше нет.
 */
export async function refreshMedia({ posts, known, telegram, now = Date.now(), alive = reachable, log = () => {} }) {
  const next = {};
  const dead = new Map(); // канал → номера постов
  let checked = 0;
  await pool(posts, 12, async (post) => {
    const before = known[post.id];
    if (before?.gone || before?.urls && now - before.at < TRUST) { next[post.id] = before; return; }
    checked++;
    const url = before?.urls?.[0] || post.media[0].url;
    if (!CDN.test(url) || await alive(url)) { next[post.id] = { urls: before?.urls || post.media.map((m) => m.url), at: now }; return; }
    const channel = post.author.handle;
    dead.set(channel, [...(dead.get(channel) || []), post]);
  });
  let renewed = 0;
  let gone = 0;
  await pool([...dead], 5, async ([channel, list]) => {
    const number = (p) => Number(p.id.split("_").pop());
    try {
      const found = await telegram.find(channel, list.map(number));
      for (const post of list) {
        const message = found.get(number(post));
        if (message === null) { next[post.id] = { gone: true, at: now }; gone++; }
        else if (message?.media.length) { next[post.id] = { urls: message.media.map((m) => m.url), at: now }; renewed++; }
        else if (known[post.id]) next[post.id] = known[post.id];
      }
    } catch (error) {
      log(`  картинки ${channel}: ${error.message}`);
      for (const post of list) if (known[post.id]) next[post.id] = known[post.id];
    }
  });
  return { known: next, checked, renewed, gone };
}
