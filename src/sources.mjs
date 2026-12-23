// Реестр издателей → списки аккаунтов для каждого сборщика и обратная связь «аккаунт → издатель».
import { TOPIC_IDS } from "./feed.mjs";
import { feedHandle } from "./provider/rss.mjs";

export const GROUPS = ["gov", "politics", "media", "author", "anonymous", "region", "economy", "culture", "sport", "diaspora", "intl"];
const list = (v) => (v == null || v === "" ? [] : Array.isArray(v) ? v : [v]);
export const accountKey = (platform, handle) => `${platform}:${String(handle).replace(/^@/, "").toLowerCase()}`;

export function expandSources(config) {
  const out = { accounts: [], facebookPages: [], telegramChannels: [], youtubeChannels: [], webFeeds: [], threadsProfiles: [] };
  const byAccount = new Map();
  const ids = new Set();
  const errors = [];
  for (const p of config.publishers || []) {
    if (!/^[a-z0-9]+$/.test(p.id || "") || ids.has(p.id)) errors.push(`${p.id || p.name}: id пустой, повторяется или не латиницей`);
    if (!p.name) errors.push(`${p.id}: нет name`);
    if (!GROUPS.includes(p.group)) errors.push(`${p.id}: неизвестный раздел ${p.group}`);
    if (p.topic && !TOPIC_IDS.includes(p.topic)) errors.push(`${p.id}: неизвестная тема ${p.topic}`);
    ids.add(p.id);
    const base = { org: p.id, name: p.name, group: p.group };
    const add = (platform, target, handle, entry) => {
      const key = accountKey(platform, handle);
      if (byAccount.has(key)) errors.push(`${p.id}: аккаунт ${key} уже есть у ${byAccount.get(key).id}`);
      byAccount.set(key, p);
      target.push({ ...base, ...entry });
    };
    for (const username of list(p.telegram)) add("telegram", out.telegramChannels, username, { username, handle: username });
    for (const id of list(p.youtube)) add("youtube", out.youtubeChannels, id, { id, handle: id });
    for (const url of list(p.rss)) {
      if (!/^https:\/\/[^\s]+$/.test(url)) { errors.push(`${p.id}: rss — нужен полный адрес ленты https://…`); continue; }
      const handle = feedHandle(url);
      add("web", out.webFeeds, handle, { url, handle, ...(p.icon ? { icon: p.icon } : {}) });
    }
    for (const handle of list(p.facebook)) add("facebook", out.facebookPages, handle, { handle, url: `https://www.facebook.com/${handle}` });
    // Аккаунт, на который ссылается официальный сайт издателя, отдельной ручной проверки не требует.
    for (const handle of list(p.x)) add("x", out.accounts, handle, { handle, confirmed: Boolean(p.site) });
    for (const username of list(p.threads)) add("threads", out.threadsProfiles, username, { username, handle: username });
  }
  if (errors.length) throw new Error(`sources.config.mjs: ${errors.join("; ")}`);
  const publisherOf = (post) => byAccount.get(accountKey(post.platform || "x", post.author?.channelId || post.author?.handle)) || null;
  return { ...config, ...out, byAccount, publisherOf };
}
