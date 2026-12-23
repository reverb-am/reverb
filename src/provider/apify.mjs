// Ограниченный автоматический запуск Actor: без повторного платного старта при сбое.
import { detectLanguage, metricNumber } from "./social-language.mjs";
import { normalizeThreadsPost } from "./threads.mjs";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const present = values => values.every(v => v !== undefined && v !== null && Number.isFinite(Number(v)) && Number(v) >= 0);
export function normalizeApifyFacebook(raw, source) {
  if (!raw.postId || !raw.url || !Number.isFinite(Date.parse(raw.time))) return null;
  if (!present([raw.likes, raw.comments, raw.shares])) return null;
  const handle = String(source.handle || source.id || raw.user?.id || "").replace(/^@/, "");
  if (!handle) return null;
  return {
    id: `fb_${raw.postId}`, platform: "facebook", url: raw.url, text: String(raw.text || ""), lang: detectLanguage(raw.text), createdAt: new Date(raw.time).toISOString(),
    author: { handle, name: source.name || raw.user?.name || handle, url: raw.user?.profileUrl || source.url || raw.facebookUrl, avatar: raw.user?.profilePic || null, verified: Boolean(source.verified), followers: source.followers || 0 },
    metrics: { likes: metricNumber(raw.likes), replies: metricNumber(raw.comments), reposts: metricNumber(raw.shares), quotes: null, views: raw.viewsCount == null ? null : metricNumber(raw.viewsCount) },
    media: (raw.media || []).map(m => ({ type: m.__typename?.includes("Video") || m.isVideo ? "video" : "photo", url: m.thumbnail || m.image?.uri || m.photo_image?.uri, width: m.image?.width, height: m.image?.height })).filter(m => typeof m.url === "string" && m.url.startsWith("https://")).slice(0, 4),
    urls: [], quoted: null, isReply: false, isRetweet: false,
  };
}
export function normalizeApifyThreads(raw, profile = {}) {
  if (raw.type !== "post") return null;
  const post = normalizeThreadsPost({ id: raw.postId, timestamp: raw.date, permalink: raw.url, username: raw.username, text: raw.text, like_count: raw.likeCount, reply_count: raw.replyCount, repost_count: raw.repostCount, quote_count: raw.quoteCount, is_verified: raw.isVerified, is_reply: raw.isReply }, { ...profile, name: raw.fullName || profile.name, followers: raw.followerCount ?? profile.followers });
  if (post) post.media = (raw.media || []).map(m => ({ type: m.type === "video" ? "video" : "photo", url: m.type === "video" ? m.thumbnailUrl : m.url, width: m.width, height: m.height })).filter(m => typeof m.url === "string" && m.url.startsWith("https://")).slice(0, 4);
  return post;
}
export function createApifyClient({ token = process.env.APIFY_TOKEN, fetchImpl = globalThis.fetch, runBudgetUsd = 2, actorBudgetUsd = 0.25, maxPosts = 100, pollMs = 3000, timeoutSecs = 240, budgetState = { reservedUsd: 0 } } = {}) {
  if (!token) throw new Error("Нет APIFY_TOKEN");
  if (!(runBudgetUsd > 0 && actorBudgetUsd > 0 && maxPosts >= 1 && maxPosts <= 500)) throw new Error("Неверные ограничения Apify");
  const stats = { calls: 0, postsReturned: 0, unranked: 0, errors: 0, incomplete: 0, reservedUsd: 0, providerReportedUsd: 0, runs: [] };
  async function request(path, options = {}) {
    stats.calls++;
    const res = await fetchImpl(`https://api.apify.com/v2${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" }, signal: AbortSignal.timeout(45000), redirect: "error" });
    if (!res.ok) throw new Error(`Apify: HTTP ${res.status}`);
    return res.json();
  }
  async function run(actor, input) {
    const charge = Math.min(actorBudgetUsd, runBudgetUsd - budgetState.reservedUsd);
    if (charge < 0.01) { stats.incomplete++; throw new Error("Apify: достигнут предел бюджета сбора"); }
    stats.reservedUsd += charge;
    budgetState.reservedUsd += charge;
    let id;
    try {
      const started = await request(`/acts/${encodeURIComponent(actor.replace("/", "~"))}/runs?timeout=${timeoutSecs}&maxTotalChargeUsd=${charge}`, { method: "POST", body: JSON.stringify(input) });
      let current = started.data;
      id = current.id;
      const deadline = Date.now() + (timeoutSecs + 60) * 1000;
      while (["READY", "RUNNING", "TIMING-OUT", "ABORTING"].includes(current.status)) {
        if (Date.now() > deadline) throw new Error("Apify: превышено время ожидания");
        await sleep(pollMs);
        current = (await request(`/actor-runs/${encodeURIComponent(id)}`)).data;
      }
      stats.runs.push({ id, actor, status: current.status, reportedUsd: current.usageTotalUsd ?? null });
      stats.providerReportedUsd += Number(current.usageTotalUsd) || 0;
      if (current.status !== "SUCCEEDED") throw new Error(`Apify: запуск ${current.status}`);
      const rows = [];
      const limit = 200;
      for (let offset = 0; ; offset += limit) {
        const batch = await request(`/datasets/${encodeURIComponent(current.defaultDatasetId)}/items?format=json&clean=true&offset=${offset}&limit=${limit}`);
        if (!Array.isArray(batch)) throw new Error("Apify: неверный формат данных");
        rows.push(...batch);
        if (batch.length < limit) break;
        if (rows.length > 10000) throw new Error("Apify: превышен предел результатов");
      }
      return rows;
    } catch (error) {
      stats.errors++;
      if (id) { try { await request(`/actor-runs/${encodeURIComponent(id)}/abort`, { method: "POST" }); } catch { /* таймаут Actor остаётся активным */ } }
      throw error;
    }
  }
  function normalize(rows, fn) {
    const posts = [];
    for (const row of rows) {
      const post = fn(row);
      if (post) posts.push(post);
      else if (row.type !== "profile") stats.unranked++;
    }
    stats.postsReturned += posts.length;
    if (!posts.length || posts.length >= maxPosts) stats.incomplete++;
    return posts;
  }
  return {
    stats,
    /** Много страниц Facebook одним запуском. Результат: имя страницы → посты. */
    async pagesPosts(pages, { since, until }) {
      const urlOf = (page) => page.url || `https://www.facebook.com/${encodeURIComponent(page.handle || page.id)}`;
      const rows = await run("apify/facebook-posts-scraper", { startUrls: pages.map((page) => ({ url: urlOf(page) })), resultsLimit: maxPosts, onlyPostsNewerThan: new Date(since).toISOString(), onlyPostsOlderThan: new Date(until).toISOString(), captionText: false });
      const clean = (v) => String(v || "").toLowerCase().replace(/^https?:\/\/(?:www\.|m\.)?facebook\.com\//, "").replace(/[/?].*$/, "");
      const byName = new Map(pages.map((page) => [clean(page.handle), page]));
      const result = new Map(pages.map((page) => [page.handle, []]));
      for (const row of rows) {
        // Чужую или неопознанную строку не приписываем никому.
        const page = [row.inputUrl, row.facebookUrl, row.pageName, row.user?.profileUrl, row.url].map(clean).map((name) => byName.get(name)).find(Boolean);
        const post = page && normalizeApifyFacebook(row, page);
        if (post) { result.get(page.handle).push(post); stats.postsReturned++; } else stats.unranked++;
      }
      if ([...result.values()].some((posts) => posts.length >= maxPosts)) stats.incomplete++;
      return result;
    },
    async pagePosts(page, { since, until }) {
      const url = page.url || `https://www.facebook.com/${encodeURIComponent(page.handle || page.id)}`;
      return normalize(await run("apify/facebook-posts-scraper", { startUrls: [{ url }], resultsLimit: maxPosts, onlyPostsNewerThan: new Date(since).toISOString(), onlyPostsOlderThan: new Date(until).toISOString(), captionText: false }), row => normalizeApifyFacebook(row, page));
    },
    async profilePosts(profile, { since, until }) {
      const rows = await run("webdata_labs/threads-scraper", { mode: "posts", usernames: [profile.username || profile.handle], maxPosts, postedAfter: new Date(since).toISOString(), postedBefore: new Date(until).toISOString(), includeProfile: true });
      const author = rows.find(row => row.type === "profile");
      return normalize(rows, row => normalizeApifyThreads(row, { ...profile, followers: author?.followerCount ?? profile.followers }));
    },
    async searchPosts(query, { since, until }) {
      stats.incomplete++; // У этого Actor поиск ограничен одной страницей.
      return normalize(await run("webdata_labs/threads-scraper", { mode: "search", searchQueries: [query], maxPosts: 20, postedAfter: new Date(since).toISOString(), postedBefore: new Date(until).toISOString() }), normalizeApifyThreads);
    },
  };
}
