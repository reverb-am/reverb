// Проверка списка источников без ключей: живы ли каналы и ссылается ли на них сайт издателя.
//   npm run check:sources            все
//   npm run check:sources hetq factor  только указанные id — удобно после добавления нового
import { loadConfig } from "../src/config.mjs";
import { USER_AGENT, fetchText, pool } from "../src/lib/pool.mjs";
import { createRssClient } from "../src/provider/rss.mjs";
import { createTelegramWebClient } from "../src/provider/telegram-web.mjs";
import { createYoutubeClient } from "../src/provider/youtube.mjs";

const { sources } = loadConfig();
const userAgent = sources.providers.userAgent || USER_AGENT;
const only = new Set(process.argv.slice(2));
const publishers = sources.publishers.filter((p) => !only.size || only.has(p.id));
if (!publishers.length) throw new Error("Таких id нет в sources.config.mjs");
const now = Date.now();
const window = { start: now - 7 * 864e5, end: now };
const telegram = createTelegramWebClient({ maxPages: 1, userAgent });
const rss = createRssClient({ maxPages: 1, userAgent });
const youtube = createYoutubeClient();
const list = (v) => (v == null ? [] : [v].flat());
const notes = new Map(publishers.map((p) => [p.id, []]));
await pool(publishers, 8, async (p) => {
  const out = notes.get(p.id);
  for (const username of list(p.telegram)) {
    try {
      const { info, posts } = await telegram.channelPosts({ username, name: p.name }, window);
      out.push(`  ${posts.length ? "✓" : "○"} t.me/${username} — «${info.title}», ${info.followers ?? "?"} подписчиков, за неделю на первой странице постов: ${posts.length}`);
      if (p.anonymous && info.followers < 20000) out.push(`  ! ${username}: автор не указан и меньше 20 тысяч подписчиков — по правилам отбора не подходит`);
    } catch (error) { out.push(`  ✗ t.me/${username} — ${error.message}`); }
  }
  for (const id of list(p.youtube)) {
    try { const { info, posts } = await youtube.channelPosts({ id, name: p.name }, window); out.push(`  ${posts.length ? "✓" : "○"} YouTube ${id} — «${info.title}», за неделю видео: ${posts.length}`); }
    catch (error) { out.push(`  ✗ YouTube ${id} — ${error.message}`); }
  }
  for (const feed of sources.webFeeds.filter((f) => f.org === p.id)) {
    try { const { posts, info } = await rss.feedPosts(feed, window); out.push(`  ${posts.length ? "✓" : "○"} ${feed.handle} — «${info.title}», за неделю на первой странице статей: ${posts.length}`); }
    catch (error) { out.push(`  ✗ ${feed.url} — ${error.message}`); }
  }
  if (p.site) {
    const html = (await fetchText(`https://${p.site}`, { attempts: 1, timeoutMs: 9000, headers: { "user-agent": userAgent } }).catch(() => "")).replace(/\\\//g, "/").toLowerCase();
    const accounts = [...list(p.telegram).map((u) => `t.me/${u}`), ...list(p.youtube), ...list(p.facebook).map((f) => `facebook.com/${f}`), ...list(p.x).map((x) => `.com/${x}`)];
    const found = accounts.filter((a) => html.includes(a.toLowerCase()));
    if (accounts.length) out.push(html ? `  ${found.length ? "✓" : "?"} ${p.site} ссылается на ${found.length} из ${accounts.length}` : `  ? ${p.site} не открылся — проверь вручную`);
  }
});
for (const p of publishers) if (notes.get(p.id).length) console.log(`${p.id} · ${p.name}\n${notes.get(p.id).join("\n")}`);
const bad = [...notes.values()].flat().filter((l) => /^\s+[✗!]/.test(l)).length;
console.log(`\nИздателей: ${publishers.length}, требуют внимания: ${bad}`);
process.exit(0);
