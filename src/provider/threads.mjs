// Публичные посты Threads через официальный Threads API.
// Profile Discovery и Keyword Search требуют соответствующих разрешений Meta.
import { detectLanguage, metricNumber } from "./social-language.mjs";

export function normalizeThreadsPost(raw, profile = {}) {
  if (!raw?.id || !Number.isFinite(Date.parse(raw?.timestamp)) || !raw?.permalink) return null;
  const handle = String(raw.username || profile.username || "").replace(/^@/, "");
  if (!handle) return null;
  const text = String(raw.text || "").trim();
  const counts = [raw.like_count, raw.repost_count, raw.quote_count, raw.reply_count];
  // Публичный API может не отдавать счётчики чужих публикаций.
  // Тогда нельзя честно поставить пост в общий рейтинг.
  if (!counts.every((value) => value !== undefined && value !== null && Number.isFinite(Number(value)) && Number(value) >= 0)) return null;
  const mediaUrl = raw.media_type === "VIDEO" ? raw.thumbnail_url : raw.media_url;
  return {
    id: `threads_${raw.id}`,
    platform: "threads",
    url: raw.permalink,
    text,
    lang: detectLanguage(text),
    createdAt: new Date(raw.timestamp).toISOString(),
    author: {
      handle,
      name: String(profile.name || handle),
      avatar: raw.profile_picture_url || profile.avatar || null,
      verified: Boolean(raw.is_verified || profile.verified),
      followers: metricNumber(profile.followers),
      url: `https://www.threads.net/@${encodeURIComponent(handle)}`,
    },
    metrics: {
      likes: metricNumber(raw.like_count),
      reposts: metricNumber(raw.repost_count),
      quotes: metricNumber(raw.quote_count),
      replies: metricNumber(raw.reply_count),
      views: raw.view_count == null ? null : metricNumber(raw.view_count),
    },
    media: typeof mediaUrl === "string" && mediaUrl.startsWith("https://") ? [{ type: raw.media_type === "VIDEO" ? "video" : "photo", url: mediaUrl }] : [],
    urls: [],
    quoted: null,
    isReply: Boolean(raw.is_reply),
    isRetweet: Boolean(raw.reposted_post),
  };
}

export function createThreadsClient({ accessToken = process.env.THREADS_ACCESS_TOKEN, fetchImpl = globalThis.fetch, maxPages = 4 } = {}) {
  if (!accessToken) throw new Error("Нет THREADS_ACCESS_TOKEN");
  const stats = { calls: 0, postsReturned: 0, unranked: 0, errors: 0, incomplete: 0 };
  async function get(url) {
    const request = new URL(url);
    if (request.origin !== "https://graph.threads.net") throw new Error("Threads: неверный адрес страницы API");
    request.searchParams.set("access_token", accessToken);
    stats.calls++;
    const res = await fetchImpl(request, { headers: { Accept: "application/json" } });
    const body = await res.json();
    if (!res.ok || body.error) {
      stats.errors++;
      throw new Error(`Threads: ${body.error?.message || `API ${res.status}`}`);
    }
    return body;
  }
  async function collect(url, profile) {
    const posts = [];
    let next = url.toString();
    for (let page = 0; next && page < maxPages; page++) {
      const body = await get(next);
      for (const raw of body.data || []) {
        const post = normalizeThreadsPost(raw, profile);
        if (post) posts.push(post);
        else stats.unranked++;
      }
      next = body.paging?.next || null;
    }
    stats.postsReturned += posts.length;
    if (next) stats.incomplete++;
    return posts;
  }
  const fields = "id,permalink,username,text,timestamp,media_type,media_url,thumbnail_url,is_quote_post,reposted_post,profile_picture_url,is_verified";
  return {
    stats,
    async profilePosts(profile) {
      const username = String(profile.username || profile.handle || "").replace(/^@/, "");
      if (!username) throw new Error("Threads-источнику нужен username");
      const url = new URL("https://graph.threads.net/profile_posts");
      url.searchParams.set("username", username);
      url.searchParams.set("fields", fields);
      return collect(url, profile);
    },
    async searchPosts(query, { since, until } = {}) {
      const url = new URL("https://graph.threads.net/keyword_search");
      url.searchParams.set("q", query);
      url.searchParams.set("search_type", "RECENT");
      url.searchParams.set("fields", fields);
      if (since) url.searchParams.set("since", String(Math.floor(since / 1000)));
      if (until) url.searchParams.set("until", String(Math.floor(until / 1000)));
      return collect(url);
    },
  };
}
