import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectPaid, hasPaidKeys, paidPlan } from "../src/collect-paid.mjs";
import { createApifyClient, normalizeApifyFacebook, normalizeApifyThreads } from "../src/provider/apify.mjs";
import { normalizeFacebookPost } from "../src/provider/facebook.mjs";
import { createSocialDataClient } from "../src/provider/socialdata.mjs";
import { normalizeThreadsPost } from "../src/provider/threads.mjs";
import { normalizeTweet } from "../src/provider/twitterapi.mjs";
import { expandSources } from "../src/sources.mjs";
import { rules } from "./fixture.mjs";

const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
const window = { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") };

test("X: сущности, ссылки, картинки, репосты; счётчики", () => {
  const t = normalizeTweet({ type: "tweet", id: "1840000000000000001", text: "@someone Fish &amp; chips — look https://t.co/abc https://t.co/media1", displayTextRange: [9, 45], createdAt: "Sat Sep 26 10:15:00 +0000 2026", lang: "en", likeCount: 10, retweetCount: 2, replyCount: 1, quoteCount: 0, viewCount: 900, author: { userName: "Tester", name: "Test", followers: 1234 }, entities: { urls: [{ url: "https://t.co/abc", display_url: "example.com/a", expanded_url: "https://example.com/a" }] }, extendedEntities: { media: [{ type: "photo", media_url_https: "https://pbs.twimg.com/p.jpg", url: "https://t.co/media1" }] } });
  assert.equal(t.text, "Fish & chips — look https://t.co/abc");
  assert.deepEqual(t.metrics, { likes: 10, reposts: 2, quotes: 0, replies: 1, views: 900 });
  assert.equal(normalizeTweet({ type: "tweet", id: "x" }), null);
  assert.equal(normalizeTweet({ id: "5", text: "RT @a: hi", author: { userName: "b" } }).isRetweet, true);
  assert.equal(normalizeTweet({ id: "5", text: "hi", author: { userName: "b" } }).metricsKnown, false);
});

test("Facebook и Threads: чего площадка не показывает — null, а не ноль", () => {
  const fb = normalizeFacebookPost({ id: "page_42", message: "Հայաստան", created_time: "2026-09-26T12:00:00+0000", permalink_url: "https://www.facebook.com/p/42", shares: { count: 7 }, reactions: { summary: { total_count: 19 } }, comments: { summary: { total_count: 4 } } }, { id: "page", handle: "example", name: "Example" });
  assert.deepEqual([fb.id, fb.lang, fb.metrics], ["fb_page_42", "hy", { likes: 19, reposts: 7, quotes: null, replies: 4, views: null }]);
  const raw = { id: "123", username: "author", text: "Հայաստան", timestamp: "2026-09-26T12:00:00Z", permalink: "https://www.threads.net/@author/post/abc", like_count: 10, repost_count: 2, quote_count: 1, reply_count: 3 };
  assert.deepEqual(normalizeThreadsPost(raw).metrics, { likes: 10, reposts: 2, quotes: 1, replies: 3, views: null });
  assert.equal(normalizeThreadsPost({ ...raw, quote_count: undefined }), null);
  assert.equal(normalizeApifyThreads({ type: "post", postId: "1", username: "w", date: "invalid", url: "https://x", likeCount: 0, replyCount: 0, quoteCount: 0, repostCount: 0 }), null);
});

test("SocialData: большие номера без потерь, продолжение страниц", async () => {
  const client = createSocialDataClient({ apiKey: "fixture", pauseMs: 0, fetchImpl: async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer fixture");
    if (url.pathname === "/twitter/user/author") return json({ id: 123, id_str: "123456789123456789", screen_name: "author" });
    return json({ tweets: [{ id: 123, id_str: "1840000000000000019", user: { screen_name: "author" }, full_text: "Hello", created_at: "2026-10-02T12:00:00Z", favorite_count: 9, retweet_count: 2, reply_count: 3, quote_count: 0 }], next_cursor: url.searchParams.get("cursor") ? "" : "next" });
  } });
  const first = await client.userTweets("author");
  assert.deepEqual([first.tweets[0].id, first.next, (await client.userTweets("author", { cursor: "next" })).next], ["1840000000000000019", "next", null]);
});

const row = (i, page = "PageOne") => ({ postId: String(i), url: `https://www.facebook.com/${page}/posts/${i}`, facebookUrl: `https://www.facebook.com/${page}/`, time: "2026-12-21T08:00:00Z", text: "Текст", likes: 10, comments: 2, shares: 3 });
const apify = (rows, seen = {}) => createApifyClient({ token: "fixture", pollMs: 0, maxPosts: 30, runBudgetUsd: 2, actorBudgetUsd: 1.5, fetchImpl: async (raw, options) => {
  const url = new URL(raw);
  if (url.pathname.includes("/acts/")) { seen.starts = (seen.starts || 0) + 1; seen.input = JSON.parse(options.body); seen.limit = url.searchParams.get("maxTotalChargeUsd"); return json({ data: { id: "run", status: "RUNNING" } }); }
  if (url.pathname === "/v2/actor-runs/run") return json({ data: { id: "run", status: "SUCCEEDED", defaultDatasetId: "d", usageTotalUsd: 0.4 } });
  return json(Number(url.searchParams.get("offset")) ? [] : rows);
} });
test("Facebook через Apify: все страницы одним запуском, чужие строки никому не приписаны", async () => {
  const seen = {};
  const client = apify([row(1), row(2, "pagetwo"), row(3, "Stranger"), { ...row(4), shares: undefined }], seen);
  const result = await client.pagesPosts([{ handle: "PageOne", name: "Один" }, { handle: "PageTwo", name: "Два" }], { since: window.start, until: window.end });
  assert.deepEqual([seen.starts, seen.input.startUrls.length, seen.limit], [1, 2, "1.5"]);
  assert.deepEqual([result.get("PageOne").length, result.get("PageTwo").length, client.stats.unranked], [1, 1, 2]);
  assert.equal(normalizeApifyFacebook({ ...row(1), shares: 0 }, { handle: "p" }).metrics.reposts, 0);
});

const config = { rules: { ...rules, maxPagesPerAccount: 2, maxPagesPerSearch: 1 }, budget: { costPer1000Tweets: 0.2, maxTweetsPerRun: 5 }, searches: [{ lang: "ru", query: "Армения" }], providers: { apify: { runBudgetUsd: 1, actorBudgetUsd: 1, maxPosts: 30 } }, publishers: [{ id: "a", name: "А", group: "media", site: "a.example", x: "acc_a", facebook: "PageOne" }, { id: "b", name: "Б", group: "author", x: "acc_b" }] };
test("без ключей платные площадки молчат; с ключом — учитывают расходы, лимит и сбой одного аккаунта", async () => {
  const sources = expandSources(config);
  assert.equal(hasPaidKeys(sources, {}), false);
  assert.equal(sources.accounts[0].confirmed, true);
  assert.equal(sources.accounts[1].confirmed, false);
  assert.deepEqual(Object.values(paidPlan(sources, { APIFY_TOKEN: "x" })).map((p) => p.ready), [false, true, true]);
  const tweet = (id, handle) => ({ id, text: "т", createdAt: "2026-12-21T08:00:00Z", author: { handle, followers: 5000 }, metrics: { likes: 1 }, isRetweet: false });
  const stats = { tweetsReturned: 0, costPer1000: 1000 };
  const x = { stats, userTweets: async (handle) => { if (handle === "acc_a") throw new Error("HTTP 500"); stats.tweetsReturned += 3; return { tweets: [tweet("1", handle), tweet("2", handle), { ...tweet("3", handle), isRetweet: true }], next: "more" }; }, search: async () => { throw new Error("не должен вызываться: лимит исчерпан"); } };
  const facebook = apify([row(1)]);
  const r = await collectPaid({ cfg: { sources, dataDir: "/nonexistent" }, window, env: { X_API_KEY: "x", APIFY_TOKEN: "x" }, clients: { x, facebook } });
  assert.deepEqual(r.posts.map((p) => p.id).sort(), ["1", "2", "fb_1"]);
  assert.deepEqual(r.report.map((e) => [e.key, e.ok]).sort(), [["facebook:pageone", true], ["x:acc_a", false], ["x:acc_b", true]]);
  assert.equal(r.partial, true, "лимит чтения исчерпан — выпуск неполный");
  assert.equal(r.stats.estCostUsd, 6.4);
});

test("робот вызывает только существующие команды", () => {
  const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
  const flow = readFileSync(".github/workflows/daily.yml", "utf8");
  for (const [, name] of flow.matchAll(/npm run ([\w:-]+)/g)) assert.ok(scripts[name], name);
  for (const [, file] of Object.values(scripts).join("\n").matchAll(/node (scripts\/[\w-]+\.mjs)/g)) assert.doesNotThrow(() => readFileSync(file), file);
  // Данные робота не должны запускать его снова.
  assert.match(flow, /paths-ignore: \["data\/days\/\*\*", "data\/profiles\.json", "data\/pages\.json"/);
});
