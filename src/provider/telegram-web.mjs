// Публичные Telegram-каналы без ключей: открытая веб-страница t.me/s/<канал>.
// Отдаёт текст, фото, дату, просмотры, реакции и число подписчиков.
// Не отдаёт пересылки и комментарии: они остаются неизвестными (null), а не нулём.
// Условия Telegram запрещают использовать эти данные для ИИ-моделей — темы размечаем словарями.
import { detectLanguage } from "./social-language.mjs";
import { USER_AGENT, fetchText, sleep } from "../lib/pool.mjs";

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", laquo: "«", raquo: "»", mdash: "—", ndash: "–", hellip: "…" };
export function decodeEntities(s) {
  return String(s ?? "").replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, code) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? all;
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
  });
}

/** «2.66K» → 2660, «1.05M» → 1050000. Telegram округляет большие числа — точнее не бывает. */
export function parseCount(value) {
  const m = String(value ?? "").trim().replace(/[\s,]/g, "").match(/^([\d.]+)([KMB])?$/i);
  if (!m) return null;
  const n = Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase()] || 1);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function htmlToText(html) {
  return decodeEntities(
    String(html ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:blockquote|p|pre)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Подпись канала в конце поста («Подписаться», @канал, ссылка на себя) — не часть сообщения. */
export function trimSignature(text, username) {
  const own = new RegExp(`(?:@|t\\.me/)${username}\\b`, "i");
  const invite = /^(?:[^\p{L}\d]*)(?:подпис(?:ывайтесь|аться|ка)|наш (?:канал|чат)|прислать новость|обратная связь|бот для связи|հետևե՛?ք|բաժանորդագրվ|միացե՛?ք|join|subscribe|follow us)/iu;
  const lines = text.split("\n");
  while (lines.length > 1) {
    const last = lines.at(-1).trim();
    const letters = last.replace(/(?:https?:\/\/)?t\.me\/\S+|https?:\/\/\S+|[@#]\S+/gi, "").replace(/[^\p{L}\d]/gu, "");
    const signature = !last || own.test(last) && letters.length < 40 || invite.test(last) && last.length < 120 || !letters && !/https?:\/\//i.test(last);
    if (!signature) break;
    lines.pop();
  }
  return lines.join("\n").trim();
}

const urlOf = (style) => style?.match(/url\(['"]?([^'")]+)['"]?\)/)?.[1] || null;
const pick = (html, re) => html.match(re)?.[1] ?? null;

function parseMedia(block) {
  const media = [];
  const add = (type, url, ratio) => {
    if (!url || !/^https:\/\//.test(url) || media.some((m) => m.url === url)) return;
    // Настоящих размеров на странице нет; пропорция нужна, чтобы лента не прыгала при загрузке.
    const r = Number(ratio);
    const size = r > 0.2 && r < 5 ? { width: 800, height: Math.round(800 / r) } : {};
    media.push({ type, url, ...size });
  };
  for (const m of block.matchAll(/<a class="(tgme_widget_message_(?:photo_wrap|video_player)[^"]*)"([^>]*)>([\s\S]*?)<\/a>/g)) {
    const [, cls, attrs, inner] = m;
    const video = cls.includes("video_player");
    const url = video ? urlOf(inner.match(/tgme_widget_message_video_thumb"[^>]*style="([^"]*)"/)?.[1]) : urlOf(attrs);
    const padding = Number(inner.match(/padding-top:\s*([\d.]+)%/)?.[1]);
    add(video ? "video" : "photo", url, attrs.match(/data-ratio="([\d.]+)"/)?.[1] || (padding ? 100 / padding : 0));
  }
  if (!media.length) add("link", urlOf(block.match(/class="link_preview_(?:image|right_image)"[^>]*style="([^"]*)"/)?.[1]));
  return media.slice(0, 4);
}

function parseReactions(block) {
  const list = [];
  for (const m of block.matchAll(/<span class="tgme_reaction([^"]*)">([\s\S]*?)<\/span>/g)) {
    if (m[1].includes("paid")) continue; // Платные звёзды — не число людей.
    const count = parseCount(m[2].replace(/<[^>]+>[^<]*<\/b>/g, "").replace(/<[^>]+>/g, ""));
    const emoji = decodeEntities(pick(m[2], /<b>([^<]+)<\/b>/) || "");
    if (count > 0) list.push([emoji, count]);
  }
  return list;
}

/** Страница t.me/s/<канал> → сведения о канале, посты и адрес предыдущей страницы. */
export function parseChannelPage(html, username) {
  const header = html.slice(html.indexOf("tgme_channel_info_header"));
  const channel = {
    title: htmlToText(pick(header, /tgme_channel_info_header_title"><span[^>]*>([\s\S]*?)<\/span><\/div>/) || pick(html, /property="og:title" content="([^"]*)"/)),
    avatar: pick(header, /tgme_page_photo_image[^>]*>\s*<img src="(https:\/\/[^"]+)"/),
    verified: /tgme_channel_info_header_labels"[^>]*><i class="verified-icon"/.test(header),
    followers: parseCount(pick(html, /counter_value">([^<]+)<\/span>\s*<span class="counter_type">subscriber/)),
    description: htmlToText(pick(html, /tgme_channel_info_description">([\s\S]*?)<\/div>/) || ""),
  };
  const messages = [];
  for (const block of html.split('<div class="tgme_widget_message_wrap').slice(1)) {
    const post = pick(block, /data-post="([^"]+)"/);
    const id = Number(post?.split("/").pop());
    const createdAt = pick(block, /<a class="tgme_widget_message_date"[^>]*><time datetime="([^"]+)"/);
    if (!id || !Number.isFinite(Date.parse(createdAt)) || /class="[^"]*service_message/.test(block)) continue;
    const forwarded = block.match(/tgme_widget_message_forwarded_from_name"(?:[^>]*href="([^"]*)")?[^>]*>([\s\S]*?)<\/(?:a|span)>/);
    const text = htmlToText(pick(block, /<div class="tgme_widget_message_text js-message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/) || "")
      || htmlToText(pick(block, /tgme_widget_message_poll_question"[^>]*>([\s\S]*?)<\/div>/) || "");
    const links = [...block.matchAll(/<a href="(https?:\/\/[^"]+)"/g)].map((m) => decodeEntities(m[1])).filter((u) => !/^https?:\/\/(?:t\.me|telegram\.(?:me|org))\//i.test(u));
    const preview = { title: htmlToText(pick(block, /link_preview_title"[^>]*>([\s\S]*?)<\/div>/) || "") || null };
    messages.push({
      id, createdAt: new Date(createdAt).toISOString(),
      text: trimSignature(text, username), preview, links: [...new Set(links)].slice(0, 3),
      forwarded: forwarded ? { url: forwarded[1] || null, name: htmlToText(forwarded[2]) } : null,
      reactions: parseReactions(block), views: parseCount(pick(block, /tgme_widget_message_views">([^<]+)</)),
      media: parseMedia(block),
    });
  }
  const before = pick(html, /tme_messages_more[^>]*data-before="(\d+)"/) || (messages.length ? String(Math.min(...messages.map((m) => m.id))) : null);
  return { channel, messages, before };
}

export function normalizeWebMessage(message, channel, info = {}) {
  const handle = String(channel.username).replace(/^@/, "");
  const text = message.text || message.preview?.title || "";
  const reactions = message.reactions.reduce((sum, [, n]) => sum + n, 0);
  return {
    id: `tg_${handle}_${message.id}`,
    platform: "telegram",
    url: `https://t.me/${handle}/${message.id}`,
    text,
    lang: detectLanguage(text),
    createdAt: message.createdAt,
    author: {
      handle,
      name: channel.name || info.title || handle,
      avatar: info.avatar || null,
      verified: Boolean(info.verified),
      followers: info.followers || 0,
      url: `https://t.me/${handle}`,
    },
    metrics: { likes: reactions, reposts: null, quotes: null, replies: null, views: message.views },
    metricsKnown: message.views !== null,
    reactions: message.reactions.slice(0, 5),
    media: message.media,
    urls: [],
    link: message.links[0] || null,
    quoted: null,
    isReply: false,
    isRetweet: Boolean(message.forwarded),
    forwardedFrom: message.forwarded,
  };
}

export function createTelegramWebClient({ fetchImpl = globalThis.fetch, maxPages = 14, pauseMs = 120, retryPauseMs = 1200, userAgent = USER_AGENT } = {}) {
  const stats = { calls: 0, postsReturned: 0, errors: 0, incomplete: 0 };
  const headers = { "user-agent": userAgent, "accept-language": "en" };
  const load = (path) => { stats.calls++; return fetchText(`https://t.me/s/${path}`, { fetchImpl, headers, redirect: "manual", retryAlso: [302], pauseMs: retryPauseMs }); };
  return {
    stats,
    /** Посты по номерам: номер → сообщение или null, если в канале его больше нет. */
    async find(username, ids) {
      const found = new Map();
      let rest = [...new Set(ids)].sort((a, b) => b - a);
      for (let page = 0; rest.length && page < maxPages; page++) {
        const { messages } = parseChannelPage(await load(`${username}?before=${rest[0] + 1}`), username);
        // Удалённым считаем пост, только если его соседи на странице есть.
        if (messages.length < 3) break;
        const have = new Map(messages.map((m) => [m.id, m]));
        const low = Math.min(...have.keys());
        for (const id of rest) if (id >= low) found.set(id, have.get(id) || null);
        rest = rest.filter((id) => id < low);
        await sleep(pauseMs);
      }
      return found;
    },
    /** Все посты канала в окне [start, end) и просмотры соседних постов — для «обычного уровня». */
    async channelPosts(channel, { start, end }) {
      const username = String(channel.username || "").replace(/^@/, "");
      if (!/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(username)) throw new Error("неверное имя канала");
      const seen = new Map();
      let info = null;
      let before = "";
      let crossed = false;
      for (let page = 0; page < maxPages; page++) {
        // Без открытого просмотра Telegram перенаправляет на страницу канала: это ошибка источника, а не пустой день.
        // Изредка он так же отвечает и живым каналам, поэтому сначала пробуем ещё раз.
        const html = await load(`${username}${before ? `?before=${before}` : ""}`);
        const parsed = parseChannelPage(html, username);
        info ||= parsed.channel;
        const fresh = parsed.messages.filter((m) => !seen.has(m.id));
        if (!fresh.length) { crossed = page > 0 || seen.size > 0; break; }
        fresh.forEach((m) => seen.set(m.id, m));
        if (fresh.some((m) => Date.parse(m.createdAt) < start)) { crossed = true; break; }
        if (!parsed.before || parsed.before === before) { crossed = true; break; }
        before = parsed.before;
        await sleep(pauseMs);
      }
      if (!seen.size) throw new Error("канал не отдаёт посты");
      if (!crossed) stats.incomplete++;
      const all = [...seen.values()];
      const posts = all
        .filter((m) => { const t = Date.parse(m.createdAt); return t >= start && t < end; })
        .map((m) => normalizeWebMessage(m, { ...channel, username }, info));
      stats.postsReturned += posts.length;
      return { posts, info, views: all.map((m) => m.views).filter((v) => v !== null), complete: crossed };
    },
  };
}
