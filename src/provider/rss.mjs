// Сайты без ключей: лента издания (RSS). Её публикуют, чтобы другие показывали заголовок
// и начало статьи со ссылкой на неё, — ровно это мы и делаем.
// Просмотров и реакций в ленте нет: они неизвестны (null), а не равны нулю.
import { createHash } from "node:crypto";
import { detectLanguage } from "./social-language.mjs";
import { decodeEntities, htmlToText } from "./telegram-web.mjs";
import { USER_AGENT, fetchText, oldestOf, sleep } from "../lib/pool.mjs";

const attr = (s, name) => decodeEntities(s.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((v) => v != null) || "");
const raw = (xml, name) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";

/** Содержимое тега как HTML: внутри CDATA он лежит как есть, без CDATA — экранирован. */
const htmlOf = (value) => (value.includes("<![CDATA[") ? value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") : decodeEntities(value)).trim();
const textOf = (html) => htmlToText(html.replace(/<(script|style|figcaption)\b[\s\S]*?<\/\1>/gi, "").replace(/<\/(?:h\d|li|div|tr|figure)>/gi, "\n"));

/** Имя ленты: домен и язык раздела — «news.am/eng», «armenianweekly.com». */
export function feedHandle(feed) {
  const url = new URL(feed);
  const section = url.pathname.match(/^\/(hy|am|arm|ru|rus|en|eng)(?=\/|$)/i)?.[1];
  return `${url.hostname.replace(/^www\./, "")}${section ? `/${section}` : ""}`.toLowerCase();
}

/** Адрес статьи без меток рассылки: по нему узнаём одну и ту же статью в следующий раз. */
export function cleanLink(value) {
  try {
    const url = new URL(decodeEntities(value).trim());
    if (!/^https?:$/.test(url.protocol)) return null;
    for (const key of [...url.searchParams.keys()]) if (/^(?:utm_|fbclid|ref$|source$)/i.test(key)) url.searchParams.delete(key);
    url.hash = "";
    return url.href;
  } catch { return null; }
}

/** Картинка — только та, которую издание само приложило к записи. */
function imageOf(item, html) {
  for (const [, attrs] of item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b([^>]*)>/gi)) {
    const url = attr(attrs, "url");
    const image = /^image\//i.test(attr(attrs, "type")) || attr(attrs, "medium") === "image" || /\.(?:jpe?g|png|webp|avif)(?:$|\?)/i.test(url);
    if (/^https:\/\//.test(url) && image) return { url, width: Number(attr(attrs, "width")), height: Number(attr(attrs, "height")) };
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const url = attr(tag, "src");
    const width = Number(attr(tag, "width"));
    // Маленькие картинки в тексте — значки и счётчики, а не иллюстрации.
    if (/^https:\/\//.test(url) && !/\.(?:gif|svg)(?:$|\?)/i.test(url) && !(width > 0 && width < 200)) return { url, width, height: Number(attr(tag, "height")) };
  }
  return null;
}

/** У части сайтов рядом с оригиналом в полмегабайта лежит версия для ленты — телефону хватает её. */
export function lighter(url) {
  return url
    .replace(/^(https:\/\/(?:www\.)?(?:news|hetq|civilnet)\.am)\/storage\/media\//, "$1/resized/480/storage/media/")
    .replace(/^(https:\/\/(?:i\.ytimg|img\.youtube)\.com\/vi\/[\w-]{11})\/(?:maxres|sd)default\./, "$1/hqdefault.")
    .replace(/^(https:\/\/gdb\.rferl\.org\/[\w-]+)_w\d+_h\d+\./, "$1_w480_h270.")
    .replace(/^(https:\/\/static\.wixstatic\.com\/media\/[^/]+)\/v1\/.*$/, "$1/v1/fill/w_640,h_360,al_c,q_75/image.jpg");
}

const same = (a, b) => a.toLowerCase().replace(/[^\p{L}\d]+/gu, "") === b.toLowerCase().replace(/[^\p{L}\d]+/gu, "");
const FOOTER = /(?:appeared first on|впервые появил(?:ась|ось|ся|ись) на|first appeared on)\b/i;

export function parseFeed(xml) {
  const first = xml.search(/<item[\s>]/i);
  const head = first < 0 ? xml : xml.slice(0, first);
  const channel = { title: textOf(htmlOf(raw(head.replace(/<image>[\s\S]*?<\/image>/i, ""), "title"))), icon: htmlOf(raw(raw(head, "image"), "url")) || null, wordpress: /<generator>[^<]*wordpress/i.test(head) };
  const items = [];
  for (const [item] of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const url = cleanLink(htmlOf(raw(item, "link")) || htmlOf(raw(item, "guid")));
    const at = Date.parse(raw(item, "pubDate") || raw(item, "dc:date"));
    const title = textOf(htmlOf(raw(item, "title"))).replace(/\s+/g, " ");
    if (!url || !Number.isFinite(at) || !title) continue;
    const html = htmlOf(raw(item, "description"));
    const body = textOf(html).split("\n").map((line) => line.trim())
      .filter((line) => line && !FOOTER.test(line) && !same(line, title) && !same(line, channel.title))
      .join("\n").replace(/\s*(?:read more|continue reading)\b.{0,80}$/i, "").replace(/\s*\[(?:…|\.{3})\]\s*$/, (m, i, s) => (/[.!?։:»”"]$/.test(s.slice(0, i)) ? "" : "…")).trim();
    items.push({ url, title, body, createdAt: new Date(at).toISOString(), image: imageOf(item, html) });
  }
  return { channel, items };
}

/** Самый крупный значок сайта с его главной страницы. */
export function parseIcon(html, base) {
  const icons = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => ({ rel: attr(tag, "rel").toLowerCase(), href: attr(tag, "href"), size: Number(attr(tag, "sizes").split("x")[0]) || 0 }))
    .filter((l) => l.href && /^(?:apple-touch-icon(?:-precomposed)?|(?:shortcut )?icon)$/.test(l.rel) && !/\.(?:ico|svg)(?:$|\?)/i.test(l.href))
    .map((l) => ({ ...l, size: l.size || (l.rel.startsWith("apple") ? 180 : 0) })).sort((a, b) => b.size - a.size);
  if (!icons.length || icons[0].size < 60) return null;
  try { const url = new URL(icons[0].href, base); return url.protocol === "https:" ? url.href : null; } catch { return null; }
}

export function normalizeArticle(item, feed, info = {}) {
  const { image } = item;
  const sized = image && [image.width, image.height].every((n) => Number.isInteger(n) && n > 0) ? { width: image.width, height: image.height } : {};
  return {
    id: `web_${feed.org}_${createHash("sha256").update(item.url).digest("hex").slice(0, 12)}`,
    platform: "web",
    url: item.url,
    text: item.body ? `${item.title}\n${item.body}` : item.title,
    lang: detectLanguage(item.title),
    createdAt: item.createdAt,
    author: { handle: feed.handle, name: feed.name || info.title || feed.handle, avatar: info.avatar || null, verified: false, followers: 0, url: `https://${feed.handle}` },
    metrics: { likes: null, reposts: null, quotes: null, replies: null, views: null },
    media: image ? [{ type: "photo", url: lighter(image.url), ...sized }] : [],
    urls: [], link: null, quoted: null, isReply: false, isRetweet: false,
  };
}

export function createRssClient({ fetchImpl = globalThis.fetch, maxPages = 10, pauseMs = 150, userAgent = USER_AGENT } = {}) {
  const stats = { calls: 0, postsReturned: 0, errors: 0, incomplete: 0 };
  const headers = { "user-agent": userAgent, accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5" };
  const read = (url, options = {}) => { stats.calls++; return fetchText(url, { fetchImpl, headers, ...options }); };
  return {
    stats,
    /** Значок сайта меняется редко: его читаем раз в неделю и храним в data/profiles.json. */
    async icon(feed) {
      let base = `https://${feed.handle}/`;
      const open = () => read(base, { attempts: 1, headers: { ...headers, accept: "text/html" } });
      let html = await open();
      const moved = html.length < 2000 && html.match(/http-equiv="refresh"[^>]*url=['"]?([^'">]+)/i)?.[1];
      if (moved && new URL(moved, base).hostname === new URL(base).hostname) { base = new URL(moved, base).href; html = await open(); }
      return parseIcon(html, base);
    },
    async feedPosts(feed, { start, end }) {
      const seen = new Map();
      let info = null;
      let complete = false;
      for (let page = 1; page <= maxPages; page++) {
        const url = new URL(feed.url);
        if (page > 1) url.searchParams.set("paged", String(page));
        // Продолжение ленты есть не у всех; если его нет, берём то, что уже прочитали.
        const xml = await read(url.href, page > 1 ? { attempts: 1 } : {}).catch((error) => { if (page === 1) throw error; return ""; });
        const { channel, items } = parseFeed(xml);
        info ||= channel;
        const fresh = items.filter((item) => !seen.has(item.url));
        fresh.forEach((item) => seen.set(item.url, item));
        if (!fresh.length) break;
        if (fresh.some((item) => Date.parse(item.createdAt) < start)) { complete = true; break; }
        if (!info.wordpress) break;
        await sleep(pauseMs);
      }
      if (!seen.size) throw new Error("в ленте нет статей");
      if (!complete) stats.incomplete++;
      const posts = [...seen.values()].filter((item) => { const t = Date.parse(item.createdAt); return t >= start && t < end; }).map((item) => normalizeArticle(item, feed, { ...info, avatar: feed.avatar }));
      stats.postsReturned += posts.length;
      return { posts, info, views: [], complete, since: oldestOf([...seen.values()].map((item) => item.createdAt)) };
    },
  };
}
