// Ссылки между сайтом и ботом. Со страницы поста бот открывается сразу «с темой»: t.me/<бот>?start=ru-r-261222-tg_канал_1
// Тот же адрес бот прячет в свои сообщения: по ответу на них он понимает, о чём речь, и ничего не запоминает о людях.
import { createHash } from "node:crypto";
import { cleanLink } from "./provider/rss.mjs";
import { domainOf } from "./text.mjs";

/** r — убрать, e — ошибка, s — источник, o — мнение, w — просто написать. */
export const TOPICS = ["r", "e", "s", "o", "w"];
const POST_ID = /^(?:tg|yt|web|fb|x|th)_[\w-]+$/;
export const isPostId = (s) => POST_ID.test(s);

export function startParam({ lang, topic, id = "", date = "" }) {
  const full = id ? `${lang}-${topic}-${date.replace(/-/g, "").slice(2) || "0"}-${id}` : `${lang}-${topic}`;
  return full.length <= 64 && /^[\w-]+$/.test(full) ? full : `${lang}-${topic}`; // предел Telegram
}
export function parseStart(param) {
  const m = String(param || "").match(/^([a-z]{2})-([a-z])(?:-(0|\d{6})-([\w-]+))?$/);
  if (!m || !TOPICS.includes(m[2]) || (m[4] && !isPostId(m[4]))) return null;
  const d = m[3];
  return { lang: m[1], topic: m[2], id: m[4] || "", date: d && d !== "0" ? `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}` : "" };
}
export const botUrl = (site, param = "") => `https://t.me/${site.social.telegramBot}${param ? `?start=${param}` : ""}`;

const spelled = (publisher, platform, handle) => [publisher?.[platform]].flat().find((h) => String(h).toLowerCase() === handle.toLowerCase());

/** Чей это пост: { id, org, name, url }. Для YouTube источник по номеру видео не узнать. */
export function describeId(id, sources) {
  if (id.startsWith("tg_")) {
    const cut = id.lastIndexOf("_");
    const handle = id.slice(3, cut);
    const p = sources.byAccount.get(`telegram:${handle.toLowerCase()}`);
    return { id, org: p?.id || "", name: p?.name || handle, url: `https://t.me/${handle}/${id.slice(cut + 1)}` };
  }
  if (id.startsWith("yt_")) return { id, org: "", name: "YouTube", url: `https://www.youtube.com/watch?v=${id.slice(3)}` };
  const org = id.startsWith("web_") ? id.slice(4, id.lastIndexOf("_")) : "";
  return { id, org, name: sources.publishers.find((p) => p.id === org)?.name || "", url: "" };
}

/** Что за пост или источник имеет в виду человек: ссылка на наш сайт, на Telegram, YouTube, статью или номер поста. */
export function refOf(text, sources) {
  const bare = String(text).trim().match(/(?:^|\s)((?:tg|yt|web|fb|x|th)_[\w-]+)(?=\s|$)/)?.[1];
  if (bare) return describeId(bare, sources);
  for (const [raw] of String(text).matchAll(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s<>"«»]*/gi)) {
    const link = (/^https?:/i.test(raw) ? raw : `https://${raw}`).replace(/[).,;:!?։]+$/u, "");
    const own = link.match(/\/p\/(\d{4}-\d\d-\d\d)\/([\w-]+)/) || link.match(/()#op-([\w-]+)/);
    if (own && isPostId(own[2])) return { ...describeId(own[2], sources), date: own[1] };
    const tg = link.match(/^https?:\/\/(?:t|telegram)\.me\/(?:s\/)?([A-Za-z]\w{3,31})(?:\/(\d+))?/i);
    if (tg) {
      const p = sources.byAccount.get(`telegram:${tg[1].toLowerCase()}`);
      const handle = spelled(p, "telegram", tg[1]) || tg[1];
      return tg[2] ? describeId(`tg_${handle}_${tg[2]}`, sources) : { id: "", org: p?.id || "", name: p?.name || handle, url: `https://t.me/${handle}` };
    }
    const yt = link.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/i);
    if (yt) return describeId(`yt_${yt[1]}`, sources);
    const host = domainOf(link);
    const feed = sources.webFeeds.find((f) => domainOf(f.url) === host || f.handle.split("/")[0] === host);
    const p = sources.publishers.find((x) => x.id === feed?.org) || sources.publishers.find((x) => x.site && x.site.replace(/^www\./, "").split("/")[0] === host);
    const article = new URL(link).pathname.length > 1;
    const url = article && cleanLink(link);
    return { id: feed && url ? `web_${feed.org}_${createHash("sha256").update(url).digest("hex").slice(0, 12)}` : "", org: p?.id || "", name: p?.name || host, url: link };
  }
  return null;
}
