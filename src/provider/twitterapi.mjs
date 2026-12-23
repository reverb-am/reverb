// Адаптер провайдера данных twitterapi.io (сторонний API для чтения X).
// Сменить провайдера = переписать этот файл, сохранив форму normalizeTweet().
// Документация: https://docs.twitterapi.io

import { parseTwitterDate } from "../lib/dates.mjs";

const DEFAULT_BASE = "https://api.twitterapi.io";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createClient({
  apiKey = process.env.X_API_KEY,
  baseUrl = process.env.X_API_BASE_URL || DEFAULT_BASE,
  fetchImpl = globalThis.fetch,
  pauseMs = 250,
  log = () => {},
} = {}) {
  if (!apiKey) {
    throw new Error(
      "Нет ключа X_API_KEY. Добавь его в секреты GitHub (Settings → Secrets → Actions) или в файл .env"
    );
  }
  const stats = { calls: 0, tweetsReturned: 0, errors: 0 };

  async function get(path, params) {
    const url = new URL(path, baseUrl);
    for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
    for (let attempt = 1; attempt <= 4; attempt++) {
      stats.calls++;
      let res;
      try {
        res = await fetchImpl(url, { headers: { "X-API-Key": apiKey, Accept: "application/json" }, signal: AbortSignal.timeout(45000), redirect: "error" });
      } catch (e) {
        if (attempt === 4) throw e;
        await sleep(1000 * attempt);
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        if (attempt === 4) throw new Error(`API ${res.status} на ${path}`);
        const wait = Math.min(10000, Number(res.headers.get("retry-after")) * 1000 || 1500 * attempt);
        log(`  ${res.status}, повтор через ${Math.round(wait / 1000)} с`);
        await sleep(wait);
        continue;
      }
      const body = await res.text();
      if (!res.ok) {
        stats.errors++;
        const hint =
          res.status === 401 || res.status === 403
            ? " — проверь ключ X_API_KEY и баланс кредитов"
            : res.status === 402
            ? " — закончились кредиты у провайдера"
            : "";
        throw new Error(`API ${res.status} на ${path}${hint}`);
      }
      await sleep(pauseMs);
      try {
        return JSON.parse(body);
      } catch {
        throw new Error(`API вернул не JSON на ${path}`);
      }
    }
  }

  const tweetList = (d) => d?.tweets ?? d?.data?.tweets ?? [];
  const nextCursor = (d) =>
    (d?.has_next_page ?? d?.data?.has_next_page) ? d?.next_cursor ?? d?.data?.next_cursor ?? null : null;

  return {
    stats,
    /** Страница последних постов аккаунта (до 20 штук). */
    async userTweets(handle, { cursor = "", includeReplies = false } = {}) {
      const d = await get("/twitter/user/last_tweets", {
        userName: handle,
        cursor,
        includeReplies: String(includeReplies),
      });
      const raw = tweetList(d);
      stats.tweetsReturned += raw.length;
      return { tweets: raw.map(normalizeTweet).filter(Boolean), next: nextCursor(d) };
    },
    /** Страница поиска (до 20 штук). queryType: "Top" | "Latest". */
    async search(query, { cursor = "", queryType = "Top" } = {}) {
      const d = await get("/twitter/tweet/advanced_search", { query, queryType, cursor });
      const raw = tweetList(d);
      stats.tweetsReturned += raw.length;
      return { tweets: raw.map(normalizeTweet).filter(Boolean), next: nextCursor(d) };
    },
    /** Профиль аккаунта — для автопроверки списка источников. */
    async userInfo(handle) {
      const d = await get("/twitter/user/info", { userName: handle });
      const u = d?.data ?? null;
      if (!u || u.unavailable) return null;
      return {
        handle: u.userName ?? handle,
        name: u.name ?? "",
        description: u.description ?? u.profile_bio?.description ?? "",
        followers: Number(u.followers ?? 0),
        verified: Boolean(u.isBlueVerified || u.verifiedType),
        verifiedType: u.verifiedType ?? null,
        avatar: u.profilePicture ?? null,
      };
    },
  };
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function unescapeEntities(s) {
  return String(s ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function normalizeMedia(t) {
  const list =
    t.extendedEntities?.media ??
    t.extended_entities?.media ??
    t.entities?.media ??
    t.media ??
    [];
  return (Array.isArray(list) ? list : [])
    .map((m) => ({
      type: m.type === "animated_gif" ? "gif" : m.type === "video" ? "video" : "photo",
      url: m.media_url_https ?? m.media_url ?? null,
      width: num(m.original_info?.width ?? m.sizes?.large?.w),
      height: num(m.original_info?.height ?? m.sizes?.large?.h),
      tco: m.url ?? null,
    }))
    .filter((m) => typeof m.url === "string" && m.url.startsWith("https://"))
    .slice(0, 4);
}

/** Сырой пост провайдера → единая форма проекта. */
export function normalizeTweet(t) {
  if (!t || (t.type && t.type !== "tweet")) return null;
  const id = String(t.id ?? t.id_str ?? "");
  if (!/^\d+$/.test(id)) return null;
  const a = t.author ?? t.user ?? {};
  const handle = String(a.userName ?? a.screen_name ?? a.username ?? "");
  if (!handle) return null;

  const media = normalizeMedia(t);
  // Индексы X считаются по уже раскодированному тексту (&amp; → &), поэтому сначала раскодируем.
  let text = unescapeEntities(t.text ?? t.full_text ?? "");
  const range = t.displayTextRange ?? t.display_text_range;
  const chars = Array.from(text);
  if (Array.isArray(range) && range.length === 2 && range[0] >= 0 && range[1] <= chars.length && range[0] < range[1]) {
    text = chars.slice(range[0], range[1]).join("");
  }
  for (const m of media) if (m.tco) text = text.split(m.tco).join("");
  text = text.trim();

  const urls = (t.entities?.urls ?? [])
    .filter((u) => u?.url)
    .map((u) => ({ url: u.url, display: u.display_url ?? u.expanded_url ?? u.url, expanded: u.expanded_url ?? u.url }));

  const q = t.quoted_tweet;
  const quoted =
    q && (q.id || q.id_str)
      ? {
          id: String(q.id ?? q.id_str),
          handle: q.author?.userName ?? "",
          name: q.author?.name ?? "",
          text: unescapeEntities(q.text ?? "").slice(0, 400),
          url: q.url ?? `https://x.com/${q.author?.userName ?? "i"}/status/${q.id ?? q.id_str}`,
        }
      : null;

  return {
    id,
    platform: "x",
    metricsKnown: [t.likeCount ?? t.favorite_count, t.retweetCount ?? t.retweet_count, t.quoteCount ?? t.quote_count, t.replyCount ?? t.reply_count].every(v => v != null && Number.isFinite(Number(v)) && Number(v) >= 0),
    url: `https://x.com/${handle}/status/${id}`,
    text,
    lang: t.lang && t.lang !== "und" && t.lang !== "zxx" ? t.lang : null,
    createdAt: parseTwitterDate(t.createdAt ?? t.created_at),
    author: {
      handle,
      name: String(a.name ?? handle),
      avatar: a.profilePicture ?? a.profile_image_url_https ?? null,
      verified: Boolean(a.isBlueVerified || a.verifiedType || a.verified),
      followers: num(a.followers ?? a.followers_count),
    },
    metrics: {
      likes: num(t.likeCount ?? t.favorite_count),
      reposts: num(t.retweetCount ?? t.retweet_count),
      quotes: num(t.quoteCount ?? t.quote_count),
      replies: num(t.replyCount ?? t.reply_count),
      views: (t.viewCount ?? t.views) == null ? null : num(t.viewCount ?? t.views),
    },
    media,
    urls,
    quoted,
    isReply: Boolean(t.isReply ?? t.in_reply_to_status_id_str),
    isRetweet: Boolean(t.retweeted_tweet ?? t.retweeted_status) || /^RT @/.test(String(t.text ?? "")),
  };
}
