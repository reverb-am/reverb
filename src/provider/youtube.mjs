// YouTube без ключей: официальная лента канала (RSS) с просмотрами и оценками.
// Лента отдаёт только 15 последних видео — у очень активных каналов часть дня может не попасть,
// такой сбор честно помечается неполным. Комментарии неизвестны (null).
import { detectLanguage } from "./social-language.mjs";
import { decodeEntities, parseCount } from "./telegram-web.mjs";
import { fetchText, oldestOf } from "../lib/pool.mjs";

const FEED_LIMIT = 15;
const pick = (s, re) => s.match(re)?.[1] ?? null;

export function parseYoutubeFeed(xml) {
  return xml.split("<entry>").slice(1).map((entry) => {
    const id = pick(entry, /<yt:videoId>([\w-]{11})<\/yt:videoId>/);
    const createdAt = pick(entry, /<published>([^<]+)</);
    if (!id || !Number.isFinite(Date.parse(createdAt))) return null;
    const number = (re) => { const v = pick(entry, re); return v === null ? null : Number(v); };
    return {
      id, createdAt: new Date(createdAt).toISOString(),
      title: decodeEntities(pick(entry, /<title>([\s\S]*?)<\/title>/) || "").trim(),
      description: decodeEntities(pick(entry, /<media:description>([\s\S]*?)<\/media:description>/) || "").trim(),
      short: /rel="alternate" href="https:\/\/www\.youtube\.com\/shorts\//.test(entry),
      views: number(/<media:statistics views="(\d+)"/),
      likes: number(/<media:starRating count="(\d+)"/),
    };
  }).filter(Boolean);
}

/** Подписчики и аватар со страницы канала. Рядом бывают чужие каналы — берём число только возле своего имени. */
export function parseYoutubeProfile(html) {
  const plain = html.replace(/[\u200e\u2068\u2069]|\\u(?:200e|2068|2069)/g, "");
  const handle = pick(plain, /"vanityChannelUrl":"https?:\/\/www\.youtube\.com\/@([^"]+)"/);
  const near = handle ? plain.match(new RegExp(`@${handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} • ([\\d.,]+[KMB]?) subscriber`, "i"))?.[1] : null;
  const words = plain.match(/"accessibilityLabel":"([\d.,]+)( thousand| million)? subscribers?, /);
  return {
    handle: handle || null,
    avatar: pick(html, /property="og:image" content="(https:\/\/[^"]+)"/)?.replace(/=s\d+-/, "=s176-") || null,
    followers: parseCount(near) ?? (words ? parseCount(words[1] + ({ " thousand": "K", " million": "M" }[words[2]] || "")) : null),
  };
}

export function normalizeVideo(video, channel, info = {}) {
  return {
    id: `yt_${video.id}`,
    platform: "youtube",
    url: video.short ? `https://www.youtube.com/shorts/${video.id}` : `https://www.youtube.com/watch?v=${video.id}`,
    text: video.title,
    context: video.description.split("\n").find((line) => line.trim().length > 40)?.slice(0, 300) || "",
    lang: detectLanguage(video.title),
    createdAt: video.createdAt,
    author: {
      handle: info.handle || channel.handle || channel.id,
      channelId: channel.id,
      name: channel.name || info.title || channel.id,
      avatar: info.avatar || null,
      verified: false,
      followers: info.followers || 0,
      url: `https://www.youtube.com/channel/${channel.id}`,
    },
    metrics: { likes: video.likes ?? 0, reposts: null, quotes: null, replies: null, views: video.views },
    metricsKnown: video.views !== null,
    media: [{ type: "video", url: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`, width: 480, height: 270 }],
    urls: [], link: null, quoted: null, isReply: false, isRetweet: false,
  };
}

export function createYoutubeClient({ fetchImpl = globalThis.fetch } = {}) {
  const stats = { calls: 0, postsReturned: 0, errors: 0, incomplete: 0 };
  return {
    stats,
    /** Страница канала тяжёлая (~2 МБ), поэтому профиль читаем редко и храним в data/profiles.json. */
    async profile(channel) {
      stats.calls++;
      return parseYoutubeProfile(await fetchText(`https://www.youtube.com/channel/${channel.id}`, { fetchImpl, attempts: 1, headers: { "accept-language": "en-US,en", cookie: "SOCS=CAI" } }));
    },
    async channelPosts(channel, { start, end, profile = {} }) {
      if (!/^UC[\w-]{22}$/.test(channel.id || "")) throw new Error("нужен id канала вида UC…");
      stats.calls++;
      const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`, { fetchImpl, attempts: 2 }); // упрямые отказы переждём: collect.mjs спросит ещё раз
      const videos = parseYoutubeFeed(xml);
      const info = { ...profile, title: decodeEntities(pick(xml, /<title>([\s\S]*?)<\/title>/) || "") };
      const oldest = Math.min(...videos.map((v) => Date.parse(v.createdAt)));
      const complete = videos.length < FEED_LIMIT || oldest < start;
      if (!complete) stats.incomplete++;
      const posts = videos.filter((v) => { const t = Date.parse(v.createdAt); return t >= start && t < end; }).map((v) => normalizeVideo(v, channel, info));
      stats.postsReturned += posts.length;
      return { posts, info, views: videos.map((v) => v.views).filter((v) => v !== null), complete, since: oldestOf(videos.map((v) => v.createdAt)) };
    },
  };
}
