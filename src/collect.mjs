// Сбор без ключей: Telegram, YouTube и ленты сайтов. Остальные площадки — в collect-paid.mjs.
// Сбой одного источника не ломает выпуск: он попадает в отчёт и на страницу «Источники».
import { accountKey } from "./sources.mjs";
import { pool, sleep } from "./lib/pool.mjs";
import { createRssClient } from "./provider/rss.mjs";
import { createTelegramWebClient } from "./provider/telegram-web.mjs";
import { createYoutubeClient } from "./provider/youtube.mjs";

const WEEK = 7 * 864e5;

/** Канал с выключенными реакциями показывает у всех постов ноль. Это «неизвестно», а не «никому не интересно». */
export function hideDisabledReactions(posts) {
  if (posts.length < 6 || posts.some((p) => p.metrics.likes > 0)) return posts;
  return posts.map((p) => ({ ...p, metrics: { ...p.metrics, likes: null } }));
}

/** Строка, которой канал заканчивает пост за постом («Читайте нас в…»), — подпись, а не новость. */
export function dropBoilerplate(posts) {
  const norm = (line) => line.toLowerCase().replace(/[^\p{L}\d@/.]+/gu, " ").trim();
  const count = new Map();
  for (const p of posts) for (const line of new Set(p.text.split("\n").slice(-4).map(norm).filter(Boolean))) count.set(line, (count.get(line) || 0) + 1);
  const repeated = (line) => { const n = count.get(norm(line)) || 0; return n >= 3 && n >= posts.length * 0.2; };
  return posts.map((p) => {
    const lines = p.text.split("\n");
    while (lines.length > 1 && (!lines.at(-1).trim() || repeated(lines.at(-1)))) lines.pop();
    return lines.length === p.text.split("\n").length ? p : { ...p, text: lines.join("\n").trim() };
  });
}

export async function collectOpen({ sources, window, profiles = {}, now = Date.now(), log = () => {}, telegram, youtube, web, secondTryMs = 6000 }) {
  const settings = sources.providers?.telegramWeb || {};
  const userAgent = sources.providers?.userAgent || undefined;
  const tg = telegram || createTelegramWebClient({ ...settings, userAgent });
  const yt = youtube || createYoutubeClient();
  const rss = web || createRssClient({ ...sources.providers?.rss, userAgent });
  const posts = [];
  const views = new Map();
  const report = [];
  const again = [];
  const silent = new Map(); // площадка → сколько отказов подряд при второй попытке
  const read = async (platform, channel, work, last = false) => {
    const key = accountKey(platform, channel.username || channel.id || channel.handle);
    try {
      if (silent.get(platform) >= 4) throw new Error("площадка не отвечает");
      const result = await work(key);
      silent.delete(platform);
      posts.push(...result.posts);
      views.set(key, result.views);
      report.push({ key, org: channel.org, ok: true, posts: result.posts.length, ...(result.complete ? {} : { incomplete: true }), ...(result.since == null ? {} : { since: result.since }) });
    } catch (error) {
      if (!last) { again.push([platform, channel, work]); return; }
      silent.set(platform, (silent.get(platform) || 0) + 1);
      report.push({ key, org: channel.org, ok: false, posts: 0, error: error.message });
      log(`  ✗ ${key}: ${error.message}`);
    }
  };
  const fresh = (p) => p?.at && now - Date.parse(p.at) < WEEK;
  const faceOf = (org) => [...sources.telegramChannels.map((c) => [c.org, accountKey("telegram", c.username)]), ...sources.youtubeChannels.map((c) => [c.org, accountKey("youtube", c.id)])]
    .filter(([id]) => id === org).map(([, key]) => profiles[key]?.avatar).find(Boolean) || null;
  // Профиль YouTube тяжёлый: за один сбор обновляем не больше десяти, кроме первого раза.
  const stale = sources.youtubeChannels.filter((c) => !fresh(profiles[accountKey("youtube", c.id)]));
  const missing = stale.filter((c) => !profiles[accountKey("youtube", c.id)]);
  const refresh = new Set((missing.length ? missing : stale.slice(0, 10)).map((c) => c.id));
  await Promise.all([
    pool(sources.telegramChannels, settings.parallel || 6, (channel) => read("telegram", channel, async (key) => {
      const result = await tg.channelPosts(channel, window);
      const { title, avatar, followers, verified, description } = result.info;
      profiles[key] = { title, avatar, followers, verified, description: description.slice(0, 200), at: new Date(now).toISOString() };
      return { ...result, posts: dropBoilerplate(hideDisabledReactions(result.posts)) };
    })),
    pool(sources.youtubeChannels, 3, (channel) => read("youtube", channel, async (key) => {
      if (refresh.has(channel.id)) {
        const profile = await yt.profile(channel).catch(() => null);
        if (profile) profiles[key] = { ...profile, at: new Date(now).toISOString() };
      }
      return yt.channelPosts(channel, { ...window, profile: profiles[key] || {} });
    })),
    pool(sources.webFeeds || [], sources.providers?.rss?.parallel || 6, (feed) => read("web", feed, async (key) => {
      const face = feed.icon || faceOf(feed.org);
      // Значок с самого сайта нужен, только если у издателя нет аватара. Не нашли — ещё раз попробуем завтра.
      const known = profiles[key];
      const recent = known?.at && now - Date.parse(known.at) < (known.avatar ? WEEK : 864e5);
      if (feed.icon) profiles[key] = { avatar: feed.icon, at: new Date(now).toISOString() };
      else if (!face && !recent) profiles[key] = { avatar: await rss.icon(feed).catch(() => null), at: new Date(now).toISOString() };
      return rss.feedPosts({ ...feed, avatar: face || profiles[key]?.avatar }, window);
    })),
  ]);
  // Площадка может отказать, когда спрашивают о многих каналах сразу (YouTube отвечает 503).
  // Не ответивших спрашиваем ещё раз: после всех, по одному и не торопясь. Четыре отказа подряд — площадка
  // недоступна целиком, и мы оставляем её до следующего сбора (память вернёт то, что читали раньше).
  if (again.length) {
    await sleep(secondTryMs);
    for (const [platform, channel, work] of again.splice(0)) await read(platform, channel, work, true);
  }
  return { posts, views, report, stats: { telegram: tg.stats, youtube: yt.stats, web: rss.stats } };
}
