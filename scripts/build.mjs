// Сборка сайта: data/*.json → готовая папка dist/ (страницы, данные ленты, картинки, RSS, sitemap).
//   npm run build                 полная сборка
//   npm run build -- --html-only  быстро обновить страницы и стили поверх полной сборки, без картинок
//   npm run build -- --no-cards   полная сборка с одной общей картинкой для соцсетей (для тестов)
import { botData } from "../src/bot-data.mjs";
import { heatDrivers, heatOf } from "../src/heat.mjs";
import { hiddenPolls } from "../src/hidden.mjs";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, dirname, join, resolve, sep } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { ROOT, loadConfig } from "../src/config.mjs";
import { bundle } from "../src/bundle.mjs";
import { computeVoices, leadOf, loadAccountsReport, loadDays, loadHidden, loadLive, resolveDay, storyByPost } from "../src/data.mjs";
import { loadPages, loadProfiles } from "../src/day-store.mjs";
import { loadMedia } from "../src/media.mjs";
import { paidPlan } from "../src/collect-paid.mjs";
import { RES_RULES, t } from "../src/i18n.mjs";
import { cachedImage, dropUnused } from "../src/image-cache.mjs";
import { addDays, todayIn, ymdIn } from "../src/lib/dates.mjs";
import { dayCard, defaultCard, opinionCardImage, storyCardImage } from "../src/og.mjs";
import { pollLang } from "../src/poll-plan.mjs";
import { loadPolls, pickPoll, sameQuote } from "../src/polls.mjs";
import { resonance } from "../src/resonance.mjs";
import { resonancePage, said, speaker, versionOf } from "../src/render/resonance.mjs";
import { makeCtx, paths } from "../src/render/context.mjs";
import { adsTxt, robots, rss, sitemap } from "../src/render/feeds.mjs";
import { iconSprite } from "../src/render/icons.mjs";
import { renderDocument, renderMoved } from "../src/render/layout.mjs";
import { aboutPage, archivePage, dayPage, notFoundPage, privacyPage, sourcesPage, storyPage, voicesPage } from "../src/render/pages.mjs";
import { studioPage } from "../src/render/studio.mjs";
import { auditSite } from "../src/site-audit.mjs";
import { oneLine } from "../src/text.mjs";
import { nameOf, risingStories } from "../src/ui/story.mjs";
import { packDay } from "../src/ui/view.mjs";

const started = Date.now();
const cfg = loadConfig();
const { site } = cfg;
const tz = site.timeZone;
const htmlOnly = process.argv.includes("--html-only");
const noCards = process.argv.includes("--no-cards");
const OUTPUT = cfg.distDir;
// Полная сборка готовится рядом: старый сайт доступен до успешного завершения.
const DIST = htmlOnly ? OUTPUT : `${OUTPUT}.building-${process.pid}`;
if (!htmlOnly) process.on("exit", () => rmSync(DIST, { recursive: true, force: true }));
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => process.exit(130));
// Остатки сборок, которые оборвались раньше. Если оборвалась сама замена — возвращаем прежний сайт.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };
for (const name of existsSync(dirname(OUTPUT)) ? readdirSync(dirname(OUTPUT)) : []) {
  const [, kind, pid] = name.startsWith(`${basename(OUTPUT)}.`) && name.slice(basename(OUTPUT).length).match(/^\.(building|previous)-(\d+)$/) || [];
  if (!kind || alive(Number(pid))) continue;
  const path = join(dirname(OUTPUT), name);
  if (kind === "previous" && !existsSync(OUTPUT)) renameSync(path, OUTPUT);
  else rmSync(path, { recursive: true, force: true });
}
if (htmlOnly && !existsSync(join(DIST, "og"))) throw new Error("Сначала нужна полная сборка: npm run build");
if (htmlOnly) for (const lang of site.languages) rmSync(join(DIST, lang), { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

let files = 0;
function write(path, content) {
  const file = resolve(DIST, path.replace(/^\//, "").replace(/(^|\/)$/, "$1index.html"));
  if (!file.startsWith(resolve(DIST) + sep)) throw new Error("Недопустимый путь выходного файла");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  files++;
}

// ── данные ──
const hidden = loadHidden(cfg.dataDir);
const profiles = loadProfiles(cfg.dataDir);
const media = loadMedia(cfg.dataDir);
const settle = (day) => resolveDay(day, hidden, { page: site.topN, cap: site.maxPerAuthor, profiles, publishers: cfg.sources.publishers, media });
const savedDays = loadDays(cfg.dataDir);
const goneFromPolls = new Set(hiddenPolls(loadPolls(cfg.dataDir), savedDays, hidden).map((p) => p.url));
const polls = loadPolls(cfg.dataDir).filter((p) => !goneFromPolls.has(p.url));
const days = savedDays.map(settle).filter((d) => d.stories.length);
const latest = days[0] || null;
const live = (() => {
  const day = loadLive(cfg.dataDir);
  // Устаревшая лента «сейчас» хуже честных итогов дня.
  if (!day || latest && Date.parse(day.generatedAt) < Date.parse(latest.generatedAt) - 36e5) return null;
  const ready = settle(day);
  return ready.stories.length ? ready : null;
})();
const home = live || latest;
if (!home) throw new Error("Нет данных для публикации. Предыдущий сайт сохранён. Сначала: npm run fetch");

// ── у каких постов есть своя страница ──
// Неделю — у каждого, кого показала лента: ссылками делятся сразу. Потом — у главных сюжетов и мнений дня,
// а прежние адреса остальных открывают сюжет или итоги того дня (site.config.mjs → shownPageDays).
const LIVE_PAGES = 60;
const OPINION_PAGES = 12;
const from = addDays(todayIn(tz), -site.entryPageDays);
const shownFrom = addDays(todayIn(tz), -site.shownPageDays);
const entries = new Map(); // «ru/2026-12-21/id» → { lang, date, id, day, story }
const moved = new Map(); // прежние адреса: то же самое, но без своей страницы
function addEntry(lang, id, day, story, inArchive, list = entries) {
  const date = ymdIn(tz, day.posts[id].createdAt);
  const key = `${lang}/${date}/${id}`;
  if (!list.has(key)) list.set(key, { lang, date, id, day, story, inArchive });
}
/** Сюжеты, на которые лента ссылается отдельно от списка: что набирает сейчас и что злит сильнее всего. */
const spotlight = (day) => [...risingStories(day), ...heatDrivers(day)].map((x) => x.story);
const pages = loadPages(cfg.dataDir);
for (const day of days) {
  if (day.date < from) continue;
  for (const story of day.stories.slice(0, site.topN)) for (const lang of site.languages) addEntry(lang, leadOf(day, story, lang).id, day, story, true);
  for (const saved of pages[day.date] || []) {
    const [lang, id] = saved.split("/");
    const story = day.posts[id] && storyByPost(day, id);
    if (story) addEntry(lang, id, day, story, true, day.date < shownFrom ? moved : entries);
  }
}
if (live) {
  for (const story of [...live.stories.slice(0, LIVE_PAGES), ...spotlight(live)]) for (const lang of site.languages) addEntry(lang, leadOf(live, story, lang).id, live, story, false);
  for (const [date, list] of Object.entries(pages)) for (const saved of list) {
    const [lang, id] = saved.split("/");
    const story = live.posts[id] && storyByPost(live, id);
    if (story && ymdIn(tz, live.posts[id].createdAt) === date) addEntry(lang, id, live, story, false);
  }
}
// Мнения, которыми хочется поделиться, тоже получают страницу. На неё ведёт и кнопка под опросом дня.
const opinionsOf = (day) => resonance(day).slice(0, OPINION_PAGES).flatMap((o) => site.languages.map((lang) => ({ lang, o, post: versionOf(o, lang) })));
const opinions = new Map(); // «ru/id» → мнение
for (const day of [live, ...days.filter((d) => d === latest || d.date >= from)].filter(Boolean)) for (const { lang, o, post } of opinionsOf(day)) {
  if (!opinions.has(`${lang}/${post.id}`)) opinions.set(`${lang}/${post.id}`, o);
  addEntry(lang, post.id, day, o.story, !day.live);
}
const pageSet = new Set([...entries.values()].map((e) => `${e.lang}/${e.id}`));

// ── картинки: у сюжетов — за последний день и для ленты «сейчас», у дней — за 60 дней ──
// Соцсети запоминают картинку, когда ссылкой делятся впервые; позже хватает карточки дня.
const drawn = (path) => !htmlOnly || existsSync(join(DIST, path)); // в быстрой сборке ссылаемся только на готовые картинки
const carded = new Set();
const cardJobs = [];
const illustrated = noCards ? [] : [live, ...days].filter(Boolean);
// Сначала мнения: у них своя картинка с вопросом «за или против».
for (const day of illustrated.filter((d) => d.live || d === latest)) for (const { lang, o, post } of opinionsOf(day)) {
  if (carded.has(`${lang}/${post.id}`) || !drawn(paths.ogEntry(lang, post.id))) continue;
  carded.add(`${lang}/${post.id}`);
  const words = { who: speaker(o, lang), quote: said(post, post.lang), ask: t(lang, "resAsk"), yes: t(lang, "resFor"), no: t(lang, "resAgainst") };
  cardJobs.push({ path: paths.ogEntry(lang, post.id), data: { opinion: words, at: post.createdAt, lang }, draw: () => opinionCardImage(cfg, post, words, lang) });
}
for (const day of illustrated.filter((d) => d.live || d === latest)) for (const story of day.stories.slice(0, site.topN)) for (const lang of site.languages) {
  const post = leadOf(day, story, lang);
  if (carded.has(`${lang}/${post.id}`) || !drawn(paths.ogEntry(lang, post.id))) continue;
  carded.add(`${lang}/${post.id}`);
  cardJobs.push({ path: paths.ogEntry(lang, post.id), data: { story: story.members, text: post.text, name: nameOf(post.author, lang), at: post.createdAt, lang }, draw: () => storyCardImage(cfg, day, story, post, lang) });
}
const dayCards = new Set(illustrated.filter((d) => !d.live && days.indexOf(d) < 60).map((d) => d.date));
const cardOfDay = (lang, day) => (noCards ? paths.ogDefault(lang) : day.live ? paths.ogDay(lang, "live") : dayCards.has(day.date) ? paths.ogDay(lang, day.date) : paths.ogDefault(lang));
for (const day of illustrated.filter((d) => d.live || dayCards.has(d.date))) for (const lang of site.languages) {
  const top = day.stories.slice(0, 4).map((s) => [leadOf(day, s, lang).text, s.sources, nameOf(leadOf(day, s, lang).author, lang)]);
  cardJobs.push({ path: cardOfDay(lang, day), data: { date: day.date, live: Boolean(day.live), heat: day.stats?.pulse, top, lang }, draw: () => dayCard(cfg, day, lang) });
}
for (const lang of site.languages) cardJobs.push({ path: paths.ogDefault(lang), data: { lang }, draw: () => defaultCard(cfg, lang) });

// ── страницы ──
const bundled = bundle(join(ROOT, "assets/app.js"));
const sprite = iconSprite();
const css = readFileSync(join(ROOT, "assets/site.css"), "utf8");
const assetVersion = createHash("sha256").update(bundled).update(sprite).update(css).update(readFileSync(join(ROOT, "assets/brand/reverb-mark.png"))).digest("hex").slice(0, 12);
const cardOf = (lang, post) => {
  if (carded.has(`${lang}/${post.id}`)) return paths.ogEntry(lang, post.id);
  const date = ymdIn(tz, post.createdAt);
  return dayCards.has(date) ? paths.ogDay(lang, date) : live && !noCards ? paths.ogDay(lang, "live") : paths.ogDefault(lang);
};
const context = (lang, options) => makeCtx({ cfg, polls, assetVersion, cardOf, cardOfDay, hasPage: (id) => pageSet.has(`${lang}/${id}`) }, { lang, ...options });
function emit(lang, path, altOf, make, options = {}) {
  const ctx = context(lang, { pagePath: path, altOf, absoluteLinks: options.absoluteLinks });
  write(path, renderDocument(ctx, make(ctx), { path: options.canonical || path, noindex: options.noindex, counted: options.counted }));
}

const connected = ["telegram", "youtube", "web", ...Object.entries(paidPlan(cfg.sources)).filter(([, p]) => p.ready).map(([name]) => name)];
const groups = [];
const group = (make, lastmod) => groups.push({ byLang: Object.fromEntries(site.languages.map((l) => [l, make(l)])), lastmod });
for (const lang of site.languages) {
  const homePage = (ctx) => dayPage(ctx, { day: home, prev: live ? latest?.date : days[1]?.date, next: null, isHome: true, days });
  emit(lang, paths.home(lang), paths.home, homePage);
  if (lang === site.defaultLanguage) emit(lang, "/", paths.home, homePage, { canonical: paths.home(lang) });
  days.forEach((day, i) => emit(lang, paths.day(lang, day.date), (l) => paths.day(l, day.date), (ctx) => dayPage(ctx, { day, prev: days[i + 1]?.date, next: days[i - 1]?.date, isHome: false, days })));
  emit(lang, paths.resonance(lang), paths.resonance, (ctx) => resonancePage(ctx, { day: home, days, rules: RES_RULES[lang] }));
  emit(lang, paths.archive(lang), paths.archive, (ctx) => archivePage(ctx, { days }));
  const end = latest?.date || home.date;
  emit(lang, paths.voices(lang), paths.voices, (ctx) => voicesPage(ctx, { week: computeVoices(days, end, 7), month: computeVoices(days, end, 30, { limit: 25 }) }));
  emit(lang, paths.sources(lang), paths.sources, (ctx) => sourcesPage(ctx, { latest: home, profiles, connected }));
  emit(lang, paths.about(lang), paths.about, (ctx) => aboutPage(ctx, { latest }));
  emit(lang, paths.privacy(lang), paths.privacy, privacyPage);
  write(paths.rss(lang), rss(cfg, latest || home, lang, (l, id) => pageSet.has(`${l}/${id}`)));
}
for (const { lang, date, id, day, story, inArchive } of entries.values()) {
  const post = day.posts[id];
  const lead = leadOf(day, story, lang);
  const alt = (l) => { const p = leadOf(day, story, l); return pageSet.has(`${l}/${p.id}`) ? paths.entry(l, ymdIn(tz, p.createdAt), p.id) : paths.home(l); };
  emit(lang, paths.entry(lang, date, id), (l) => (l === lang ? paths.entry(lang, date, id) : alt(l)),
    (ctx) => storyPage(ctx, { day, story, lead: post, opinion: opinions.get(`${lang}/${id}`), dayHref: ctx.href(inArchive ? paths.day(lang, day.date) : paths.home(lang)) }),
    // У сюжета один главный адрес, даже если раньше его представлял другой пост.
    { canonical: pageSet.has(`${lang}/${lead.id}`) ? paths.entry(lang, ymdIn(tz, lead.createdAt), lead.id) : undefined });
}
// Прежние адреса: страница сюжета, если она есть, иначе итоги дня, открытые на этом посте.
const storyPages = new Map();
for (const { lang, date, id, day, story } of entries.values()) { const key = `${lang}/${day.date}/${story.id}`; if (!storyPages.has(key)) storyPages.set(key, paths.entry(lang, date, id)); }
let forwards = 0;
for (const [key, { lang, date, id, day, story }] of moved) {
  if (entries.has(key)) continue;
  const path = paths.entry(lang, date, id);
  const to = storyPages.get(`${lang}/${day.date}/${story.id}`) || `${paths.day(lang, day.date)}#post-${id}`;
  write(path, renderMoved(context(lang, { pagePath: path }), { to, title: oneLine(day.posts[id].text, 140), image: cardOfDay(lang, day) }));
  forwards++;
}
emit(site.defaultLanguage, "/404.html", paths.home, notFoundPage, { absoluteLinks: true, noindex: true });
emit("ru", `/${site.studioPath}/`, paths.home, (ctx) => studioPage(ctx, { latest: latest || home, live, days, report: loadAccountsReport(cfg.dataDir), connected }), { noindex: true, counted: false });

// ── данные ленты для браузера: один файл на день, общий для трёх языков ──
for (const day of [live, ...days].filter(Boolean)) {
  const own = (set) => Object.fromEntries(site.languages.map((lang) => [lang, Object.keys(day.posts).filter((id) => set.has(`${lang}/${id}`))]));
  write(paths.data(day.live ? "live" : day.date), JSON.stringify({ ...packDay(day), pages: own(pageSet), cards: own(carded) }));
}

// Когда обновлялась лента: открытая вкладка узнаёт по этому файлу, что появилась новая.
if (live) write(paths.data("now"), JSON.stringify({ at: live.generatedAt }));

// Для бота: главное за сутки и состояние сбора.
const candidates = [];
if (latest) for (const skip = new Set(hidden.polls); candidates.length < 6;) {
  const next = pickPoll(resonance(latest), pollLang(cfg), polls, skip);
  if (!next) break;
  candidates.push({ id: next.post.id, question: next.question });
  skip.add(next.post.id);
}
const fresh = polls.filter((p) => Date.now() - Date.parse(p.at) < 3 * 864e5);
const votedOn = [live, ...days.slice(0, 4)].filter(Boolean).flatMap((d) => Object.values(d.posts)).filter((p) => p.opinion)
  .flatMap((p) => fresh.filter((x) => sameQuote(x.quote, p.opinion.quote)).map((x) => ({ post: p.id, id: x.id, url: x.url })));
// Мнение для вечернего поста: как для голосования, без обвинений. Самое спорное оставляем завтрашнему опросу, берём следующее.
const eveningQuote = (lang) => {
  const list = resonance(home);
  const next = pickPoll(list, lang, polls, new Set(hidden.polls));
  return next && pickPoll(list, lang, polls, new Set([...hidden.polls, next.post.id]))?.post || null;
};
const before = days.find((d) => d.date < home.date && heatOf(d.stats?.pulse));
const evening = {
  before: before ? { date: before.date, level: heatOf(before.stats.pulse).level } : null,
  poll: polls.filter((p) => ymdIn(tz, p.at) === home.date).map(({ who, yes, no, votes }) => ({ who, yes, no, votes }))[0] || null,
  quoteOf: eveningQuote,
};
const pollInfo = { last: polls[0] ? ymdIn(tz, polls[0].at) : "", next: candidates, voted: [...new Map(votedOn.map((v) => [v.post, v])).values()] };
write(paths.data("bot"), JSON.stringify(botData({ polls: pollInfo, evening, day: home, languages: site.languages, pageOf: (lang, p) => (pageSet.has(`${lang}/${p.id}`) ? cfg.siteUrl + paths.entry(lang, ymdIn(tz, p.createdAt), p.id) : "") })));

// ── служебные файлы ──
group(paths.home, home.date);
days.forEach((d) => group((l) => paths.day(l, d.date), d.date));
[paths.resonance, paths.archive, paths.sources, paths.voices, paths.about, paths.privacy].forEach((make) => group(make, home.date));
for (const day of days.slice(0, 14)) for (const story of day.stories.slice(0, site.topN)) group((l) => { const p = leadOf(day, story, l); return paths.entry(l, ymdIn(tz, p.createdAt), p.id); }, day.date);
write("sitemap.xml", sitemap(cfg, groups));
write("robots.txt", robots(cfg));
// Правила Cloudflare Pages: файлы с версией в адресе хранятся долго, данные ленты перепроверяются.
write("_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/data/*
  Cache-Control: public, max-age=300, must-revalidate
`);
const ads = adsTxt(cfg);
if (ads) write("ads.txt", ads);

// ── стили со шрифтами, скрипт, значки ──
const FONTS = [
  { family: "Rz Sans", pkg: "@fontsource-variable/noto-sans", prefix: "noto-sans", subsets: ["latin", "latin-ext", "cyrillic"], out: "rz-sans" },
  { family: "Rz Sans Arm", pkg: "@fontsource-variable/noto-sans-armenian", prefix: "noto-sans-armenian", subsets: ["armenian"], out: "rz-sans-arm" },
];
let fontCss = "";
mkdirSync(join(DIST, "assets/fonts"), { recursive: true });
for (const f of FONTS) {
  const dir = join(ROOT, "node_modules", f.pkg);
  const source = readFileSync(join(dir, "standard.css"), "utf8");
  for (const subset of f.subsets) {
    const range = source.split("/* ").find((b) => b.startsWith(`${f.prefix}-${subset}-standard-normal */`))?.match(/unicode-range:\s*([^;]+);/)?.[1];
    if (!range) throw new Error(`Нет подмножества ${subset} в ${f.pkg}`);
    cpSync(join(dir, "files", `${f.prefix}-${subset}-standard-normal.woff2`), join(DIST, "assets/fonts", `${f.out}-${subset}.woff2`));
    files++;
    fontCss += `@font-face{font-family:"${f.family}";font-style:normal;font-display:swap;font-weight:100 900;font-stretch:62.5% 100%;src:url(fonts/${f.out}-${subset}.woff2) format("woff2");unicode-range:${range}}\n`;
  }
}
write("assets/site.css", fontCss + css);
write("assets/app.js", bundled);
write("assets/icons.svg", sprite);
const brandMark = `data:image/png;base64,${readFileSync(join(ROOT, "assets/brand/reverb-mark.png")).toString("base64")}`;
for (const [file, size] of [["assets/reverb-mark.png", 96], ["apple-touch-icon.png", 180]]) {
  write(file, new Resvg(await satori({ type: "img", props: { src: brandMark, width: size, height: size } }, { width: size, height: size, fonts: [] }), { font: { loadSystemFonts: false } }).render().asPng());
}

// ── рисуем карточки: готовые берём из кэша, новые — по несколько сразу ──
let cached = 0;
if (!htmlOnly) {
  // Перерисовываем, только если изменился вид карточек или их собственные надписи.
  const look = createHash("sha256");
  for (const file of ["src/og.mjs", "src/text.mjs", "assets/brand/reverb-mark.png", "package-lock.json"]) look.update(readFileSync(join(ROOT, file)));
  for (const lang of site.languages) for (const key of ["tagline", "live", "dayTitle"]) look.update(t(lang, key));
  const version = look.digest("hex");
  const queue = [...cardJobs];
  const store = join(ROOT, ".cache/og");
  const used = new Set();
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const result = await cachedImage(store, { version, brand: site.brand, domain: cfg.address, data: job.data }, job.draw);
      if (result.hit) cached++;
      used.add(result.name);
      write(job.path, result.png);
    }
  }));
  if (!noCards) dropUnused(store, used);
}

const audit = auditSite(DIST, cfg.siteUrl);
if (!htmlOnly) {
  const previous = `${OUTPUT}.previous-${process.pid}`;
  if (existsSync(OUTPUT)) renameSync(OUTPUT, previous);
  try { renameSync(DIST, OUTPUT); } catch (error) { if (existsSync(previous)) renameSync(previous, OUTPUT); throw error; }
  rmSync(previous, { recursive: true, force: true });
}
console.log(`Проверено: ${audit.pages} страниц, ${audit.links} ссылок, ${audit.feeds} файлов ленты.`);
console.log(`Готово за ${((Date.now() - started) / 1000).toFixed(1)} с: ${files} файлов, страниц постов ${entries.size}, прежних адресов ${forwards}, карточек ${htmlOnly ? "—" : `${cardJobs.length} (${cached} из кэша)`}, дней ${days.length}${live ? " + лента «сейчас»" : ""} → ${OUTPUT}`);
