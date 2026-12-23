// Public Facebook Page adapter using the Meta Graph API.
// Requires Page Public Content Access or an authorized Page token.
import { detectLanguage, metricNumber } from "./social-language.mjs";

const DEFAULT_VERSION = "v26.0";

function normalizePost(raw, page) {
  const externalId = String(raw?.id || "");
  if (!externalId || !raw?.created_time) return null;
  const pageId = String(page.id);
  const handle = String(page.handle || pageId).replace(/^@/, "");
  const reactions = raw.reactions?.summary?.total_count ?? raw.likes?.summary?.total_count ?? raw.like_count;
  const shares = typeof raw.shares === "number" ? raw.shares : raw.shares?.count;
  const comments = raw.comments?.summary?.total_count ?? raw.comments_count;
  const attachments = raw.attachments?.data || [];
  const media = attachments.flatMap((a) => a.subattachments?.data || [a]).map((a) => {
    const item = a.media?.image || a.media?.source;
    const url = item?.src || item || a.url;
    return typeof url === "string" && url.startsWith("https://")
      ? { type: "photo", url, width: metricNumber(item?.width), height: metricNumber(item?.height) }
      : null;
  }).filter(Boolean).slice(0, 4);
  const text = String(raw.message || "").trim();

  return {
    id: `fb_${externalId}`,
    platform: "facebook",
    url: raw.permalink_url || `https://www.facebook.com/${externalId}`,
    text,
    lang: detectLanguage(text),
    createdAt: new Date(raw.created_time).toISOString(),
    author: {
      handle,
      name: String(page.name || handle),
      avatar: page.avatar || null,
      verified: Boolean(page.verified),
      followers: metricNumber(page.followers),
      url: page.url || `https://www.facebook.com/${encodeURIComponent(handle)}`,
    },
    metrics: {
      likes: metricNumber(reactions),
      reposts: metricNumber(shares),
      quotes: null,
      replies: metricNumber(comments),
      views: raw.views == null ? null : metricNumber(raw.views),
    },
    media,
    urls: [],
    quoted: null,
    isReply: false,
    isRetweet: false,
  };
}

export function createFacebookClient({
  accessToken = process.env.META_ACCESS_TOKEN,
  version = process.env.META_GRAPH_VERSION || DEFAULT_VERSION,
  fetchImpl = globalThis.fetch,
  maxPostsPerPage = 500,
} = {}) {
  if (!accessToken) throw new Error("Нет META_ACCESS_TOKEN — нужен токен с доступом к публичным постам Facebook Pages");
  const stats = { calls: 0, postsReturned: 0, errors: 0 };

  async function get(url) {
    const request = new URL(url);
    if (request.origin !== "https://graph.facebook.com") throw new Error("Facebook: неверный адрес страницы API");
    if (!request.searchParams.has("access_token")) request.searchParams.set("access_token", accessToken);
    stats.calls++;
    const res = await fetchImpl(request, { headers: { Accept: "application/json" } });
    const body = await res.json();
    if (!res.ok || body.error) {
      stats.errors++;
      const error = body.error?.message || `Graph API ${res.status}`;
      throw new Error(`Facebook: ${error}`);
    }
    return body;
  }

  return {
    stats,
    async pagePosts(page, { since, until } = {}) {
      if (!page?.id) throw new Error("Facebook-источнику нужен id страницы");
      const url = new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(page.id)}/posts`);
      url.searchParams.set("fields", "id,message,permalink_url,created_time,shares,reactions.limit(0).summary(true),likes.limit(0).summary(true),comments.limit(0).summary(true),attachments{media,subattachments,media_type,url}");
      url.searchParams.set("limit", String(Math.min(100, maxPostsPerPage)));
      if (since) url.searchParams.set("since", String(Math.floor(since / 1000)));
      if (until) url.searchParams.set("until", String(Math.floor(until / 1000)));

      const posts = [];
      let next = url.toString();
      while (next && posts.length < maxPostsPerPage) {
        const body = await get(next);
        const batch = (body.data || []).map((p) => normalizePost(p, page)).filter(Boolean);
        posts.push(...batch);
        stats.postsReturned += batch.length;
        next = body.paging?.next || null;
      }
      return posts;
    },
  };
}

export { normalizePost as normalizeFacebookPost };
