// Платные и ограниченные площадки: X, Facebook, Threads. Включаются только при наличии ключа.
// Читаются раз в сутки за один день, с пределами расходов из sources.config.mjs.
import { accountKey } from "./sources.mjs";
import { loadAccountsReport } from "./data.mjs";
import { createXClient, hasXKey, xProviderName } from "./provider/x.mjs";
import { createApifyClient } from "./provider/apify.mjs";
import { createFacebookClient } from "./provider/facebook.mjs";
import { createThreadsClient } from "./provider/threads.mjs";

const modeOf = (name, env) => {
  const mode = env[name] || (env.APIFY_TOKEN ? "apify" : "graph");
  if (!["apify", "graph"].includes(mode)) throw new Error(`${name}: apify или graph`);
  return mode;
};
export function paidPlan(sources, env = process.env) {
  const facebook = modeOf("FACEBOOK_PROVIDER", env);
  const threads = modeOf("THREADS_PROVIDER", env);
  return {
    x: { provider: xProviderName(env), sources: sources.accounts.length, ready: hasXKey(env) },
    facebook: { provider: facebook, sources: sources.facebookPages.length, ready: Boolean(facebook === "apify" ? env.APIFY_TOKEN : env.META_ACCESS_TOKEN) },
    threads: { provider: threads, sources: sources.threadsProfiles.length + (sources.threadsSearches || []).length, ready: Boolean(threads === "apify" ? env.APIFY_TOKEN : env.THREADS_ACCESS_TOKEN) },
  };
}
export const hasPaidKeys = (sources, env = process.env) => Object.values(paidPlan(sources, env)).some((p) => p.ready && p.sources);

export async function collectPaid({ cfg, window, log = () => {}, env = process.env, clients = {} }) {
  const { sources } = cfg;
  const { rules, budget } = sources;
  const plan = paidPlan(sources, env);
  const posts = new Map();
  const report = [];
  const state = { partial: false };
  const remember = (post, fromAccount) => {
    if (post.isRetweet) return;
    if (!posts.has(post.id) || fromAccount) posts.set(post.id, post);
  };
  const attempt = async (key, org, work) => {
    try {
      const n = await work();
      report.push({ key, org, ok: true, posts: n });
    } catch (error) {
      report.push({ key, org, ok: false, posts: 0, error: error.message });
      log(`  ✗ ${key}: ${error.message}`);
    }
  };

  const x = plan.x.ready ? clients.x || createXClient({ log }) : null;
  const apify = { ...(sources.providers?.apify || {}), budgetState: { reservedUsd: 0 } };
  const facebook = plan.facebook.ready && plan.facebook.sources ? clients.facebook || (plan.facebook.provider === "apify" ? createApifyClient(apify) : createFacebookClient()) : null;
  const threads = plan.threads.ready && plan.threads.sources ? clients.threads || (plan.threads.provider === "apify" ? createApifyClient(apify) : createThreadsClient()) : null;

  async function readX() {
    if (!x) return;
    const checked = new Map((loadAccountsReport(cfg.dataDir)?.accounts || []).map((a) => [a.handle.toLowerCase(), a]));
    const left = () => x.stats.tweetsReturned < budget.maxTweetsPerRun;
    const pages = async (limit, read, fromAccount, done = () => false) => {
      let cursor = "";
      let got = 0;
      for (let page = 1; page <= limit; page++) {
        if (!left()) { state.partial = true; break; }
        const result = await read(cursor);
        result.tweets.forEach((t) => remember({ ...t, platform: "x" }, fromAccount));
        got += result.tweets.length;
        if (!result.next || !result.tweets.length || done(result.tweets)) break;
        cursor = result.next;
        if (page === limit) state.partial = true;
      }
      return got;
    };
    for (const a of sources.accounts) {
      const status = checked.get(a.handle.toLowerCase())?.status;
      if (!a.confirmed && status && status !== "ok") { report.push({ key: accountKey("x", a.handle), org: a.org, ok: false, posts: 0, error: `ждёт проверки: ${status}` }); continue; }
      if (!left()) { state.partial = true; break; }
      await attempt(accountKey("x", a.handle), a.org, () => pages(rules.maxPagesPerAccount, (cursor) => x.userTweets(a.handle, { cursor, includeReplies: rules.includeReplies }), true,
        (tweets) => tweets.every((t) => Date.parse(t.createdAt) < window.start)));
    }
    const range = `since_time:${Math.floor(window.start / 1000)} until_time:${Math.floor(window.end / 1000)}`;
    for (const s of sources.searches) {
      if (!left()) { state.partial = true; break; }
      await attempt(`x:поиск-${s.lang}`, null, () => pages(rules.maxPagesPerSearch, (cursor) => x.search(`${s.query} ${range}`, { cursor, queryType: "Latest" }), false));
    }
  }

  async function readFacebook() {
    if (!facebook) return;
    if (facebook.pagesPosts) {
      // Все страницы одним запуском: иначе на каждую резервируется отдельный платный минимум.
      const range = { since: window.start, until: window.end };
      let result;
      try { result = await facebook.pagesPosts(sources.facebookPages, range); } catch (error) {
        for (const p of sources.facebookPages) report.push({ key: accountKey("facebook", p.handle), org: p.org, ok: false, posts: 0, error: error.message });
        log(`  ✗ Facebook: ${error.message}`);
        return;
      }
      for (const p of sources.facebookPages) {
        const own = result.get(p.handle) || [];
        own.forEach((post) => remember(post, true));
        report.push({ key: accountKey("facebook", p.handle), org: p.org, ok: true, posts: own.length });
      }
      return;
    }
    for (const p of sources.facebookPages) await attempt(accountKey("facebook", p.handle), p.org, async () => {
      const own = await facebook.pagePosts(p, { since: window.start, until: window.end });
      own.forEach((post) => remember(post, true));
      return own.length;
    });
  }

  async function readThreads() {
    if (!threads) return;
    const range = { since: window.start, until: window.end };
    for (const p of sources.threadsProfiles) await attempt(accountKey("threads", p.handle), p.org, async () => {
      const own = await threads.profilePosts(p, range);
      own.forEach((post) => remember(post, true));
      return own.length;
    });
    for (const s of sources.threadsSearches || []) await attempt(`threads:поиск-${s.lang}`, null, async () => {
      const found = await threads.searchPosts(s.query, range);
      found.forEach((post) => remember(post, false));
      return found.length;
    });
  }

  await Promise.all([readX(), readFacebook().then(readThreads)]);
  if ([facebook, threads].some((c) => c?.stats.incomplete || c?.stats.unranked)) state.partial = true;
  const read = x ? x.stats.tweetsReturned + (x.stats.profilesReturned || 0) : 0;
  const reported = [facebook, threads].reduce((sum, c) => sum + (c?.stats.providerReportedUsd || 0), 0);
  return {
    posts: [...posts.values()], report, partial: state.partial,
    stats: {
      providers: Object.fromEntries(Object.entries(plan).filter(([, p]) => p.ready && p.sources).map(([name, p]) => [name, p.provider])),
      xRead: read, apifyReservedUsd: apify.budgetState.reservedUsd, apifyReportedUsd: reported,
      estCostUsd: Math.round(((read / 1000) * (x?.stats.costPer1000 ?? budget.costPer1000Tweets) + reported) * 1000) / 1000,
    },
  };
}
