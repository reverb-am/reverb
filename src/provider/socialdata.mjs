// SocialData: тот же контракт, что у адаптера twitterapi.io.
import { normalizeTweet } from "./twitterapi.mjs";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function createSocialDataClient({ apiKey = process.env.SOCIALDATA_API_KEY, fetchImpl = globalThis.fetch, pauseMs = 250 } = {}) {
  if (!apiKey) throw new Error("Нет SOCIALDATA_API_KEY");
  const stats = { calls: 0, tweetsReturned: 0, profilesReturned: 0, errors: 0, provider: "socialdata", costPer1000: 0.2 };
  const profiles = new Map();
  async function get(path, params = {}) {
    const url = new URL(path, "https://api.socialdata.tools");
    for (const [key, value] of Object.entries(params)) if (value !== "") url.searchParams.set(key, String(value));
    for (let attempt = 0; attempt < 3; attempt++) {
      stats.calls++;
      const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, signal: AbortSignal.timeout(45000), redirect: "error" });
      if ((res.status === 429 || res.status >= 500) && attempt < 2) { await sleep(Math.min(10000, 1000 * 2 ** attempt)); continue; }
      if (!res.ok) { stats.errors++; throw new Error(`SocialData: HTTP ${res.status}`); }
      const data = await res.json();
      if (data.status === "error") { stats.errors++; throw new Error("SocialData: ошибка провайдера"); }
      if (pauseMs) await sleep(pauseMs);
      return data;
    }
  }
  async function profile(handle) {
    const key = handle.toLowerCase();
    if (!profiles.has(key)) {
      const raw = await get(`/twitter/user/${encodeURIComponent(handle)}`);
      stats.profilesReturned++;
      if (raw.protected || !raw.id_str) return null;
      profiles.set(key, raw);
    }
    return profiles.get(key);
  }
  function page(data) {
    const raw = data.tweets || [];
    stats.tweetsReturned += raw.length;
    return { tweets: raw.map(t => normalizeTweet({ ...t, id: t.id_str || t.id })).filter(Boolean), next: data.next_cursor || null };
  }
  return {
    stats,
    async userTweets(handle, { cursor = "", includeReplies = false } = {}) {
      const user = await profile(handle);
      if (!user) return { tweets: [], next: null };
      return page(await get(`/twitter/user/${encodeURIComponent(user.id_str)}/${includeReplies ? "tweets-and-replies" : "tweets"}`, { cursor }));
    },
    async search(query, { cursor = "", queryType = "Latest" } = {}) { return page(await get("/twitter/search", { query, cursor, type: queryType })); },
    async userInfo(handle) {
      const user = await profile(handle);
      return user ? { handle: user.screen_name, name: user.name || "", description: user.description || "", followers: user.followers_count || 0, verified: Boolean(user.verified), avatar: user.profile_image_url_https || null } : null;
    },
  };
}
