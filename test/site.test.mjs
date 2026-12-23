import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPreviewServer } from "../scripts/serve.mjs";
import { resolveDay } from "../src/data.mjs";
import { saveDay, saveLive } from "../src/day-store.mjs";
import { editorSummary, telegramPost, xLength, xPost } from "../src/digest.mjs";
import { cachedImage, dropUnused } from "../src/image-cache.mjs";
import { buildEdition } from "../src/edition.mjs";
import { addDays, dayWindow, todayIn } from "../src/lib/dates.mjs";
import { auditSite } from "../src/site-audit.mjs";
import { post, rules, sampleDay, site, sources } from "./fixture.mjs";

const none = { tweets: new Set(), authors: new Set() };
const yesterday = addDays(todayIn("Asia/Yerevan"), -1);
const shifted = () => sampleDay().map((p) => ({ ...p, createdAt: p.createdAt.replace("2026-12-21", yesterday) }));
const edition = (extra = {}) => buildEdition({ posts: shifted(), views: new Map(), publisherOf: sources.publisherOf, site, rules, date: yesterday, window: dayWindow(yesterday), ...extra });

test("сайт собирается целиком: страницы, языки, данные, проверка ссылок, безопасная замена", () => {
  const dir = mkdtempSync(join(tmpdir(), "reverb-site-"));
  const env = { ...process.env, DATA_DIR: join(dir, "data"), DIST_DIR: join(dir, "dist"), SITE_URL: "https://reverb.example/sub" };
  const build = () => spawnSync(process.execPath, ["scripts/build.mjs", "--no-cards"], { env, encoding: "utf8" });
  try {
    mkdirSync(env.DATA_DIR);
    const empty = build();
    assert.notEqual(empty.status, 0);
    assert.match(empty.stderr, /Нет данных для публикации/);
    assert.ok(!existsSync(env.DIST_DIR), "без данных старый сайт не трогаем");
    // Прошлая сборка оборвалась посреди замены: сайт возвращается, черновик убирается.
    for (const kind of ["previous", "building"]) { mkdirSync(`${env.DIST_DIR}.${kind}-2147483646`); writeFileSync(join(`${env.DIST_DIR}.${kind}-2147483646`, "index.html"), kind); }
    build();
    assert.equal(readFileSync(join(env.DIST_DIR, "index.html"), "utf8"), "previous");
    assert.ok(!existsSync(`${env.DIST_DIR}.building-2147483646`));

    const day = edition();
    day.stats = { ...day.stats, sources: { ok: 6, total: 7 }, failures: [{ key: "telegram:beta_hy", org: "beta", error: "HTTP 302" }] };
    saveDay(env.DATA_DIR, day);
    const now = Date.now();
    saveLive(env.DATA_DIR, buildEdition({ posts: shifted(), views: new Map(), publisherOf: sources.publisherOf, site, rules, date: todayIn("Asia/Yerevan"), window: { start: now - 3 * 864e5, end: now + 1000 }, live: true, now }));
    const result = build();
    assert.equal(result.status, 0, result.stderr);
    const read = (path) => readFileSync(join(env.DIST_DIR, path), "utf8");
    const home = read("ru/index.html");
    assert.match(home, /За последние 24 часа/);
    assert.match(home, /<link rel="canonical" href="https:\/\/reverb\.example\/sub\/ru\/">/);
    assert.ok(!home.includes("noindex") && !/DEMO/.test(home));
    assert.equal((home.match(/class="story[ "]/g) || []).length, JSON.parse(read("data/live.json")).stories.length);
    assert.match(read("hy/index.html"), /Մելքոնյան|Մելքոնյան/);
    assert.match(read(`ru/d/${yesterday}/index.html`), /Итоги дня/);
    for (const page of ["hy", "ru", "en"].flatMap((l) => ["archive", "sources", "voices", "about", "privacy"].map((p) => `${l}/${p}/index.html`))) assert.ok(existsSync(join(env.DIST_DIR, page)), page);
    const story = home.match(/href="(p\/[^"]+)"/)[1];
    const storyHtml = read(`ru/${story}index.html`);
    assert.match(storyHtml, /Как разошлась новость/);
    assert.match(storyHtml, /Как отозвались читатели/);
    assert.match(read("studio/index.html"), /<meta name="robots" content="noindex">/);
    assert.ok(!read("robots.txt").includes("studio"), "robots.txt не выдаёт адрес студии");
    const token = site.analytics.cloudflareToken;
    for (const page of ["index.html", "hy/index.html", `ru/${story}index.html`, "404.html"]) assert.equal(read(page).includes(`data-cf-beacon='{"token":"${token}","spa":false}'`), Boolean(token), `${page}: счётчик посещений`);
    assert.equal(/Cloudflare Web Analytics/.test(read("ru/privacy/index.html")), Boolean(token), "о счётчике сказано, только если он есть");
    assert.ok(!read("studio/index.html").includes("data-cf-beacon"), "студию редактора не считаем");
    assert.match(read("ru/rss.xml"), /<item><title>/);
    assert.match(read("404.html"), /data-not-found/);
    // Обращения: со страницы поста бот открывается уже с темой и номером поста.
    assert.match(storyHtml, /t\.me\/[A-Za-z_]+bot\?start=ru-r-\d{6}-tg_/);
    assert.match(read("ru/about/index.html"), /напишите нашему боту в Telegram: <a [^>]*start=ru-w/);
    assert.ok(!/\{bot\}|\{email\}|hello@/.test(read("hy/privacy/index.html") + read("en/about/index.html") + read("ru/sources/index.html")));
    assert.equal(JSON.parse(read("data/bot.json")).top.ru.length > 0, true);
    assert.ok(auditSite(env.DIST_DIR, env.SITE_URL).links > 100);
    writeFileSync(join(env.DIST_DIR, "ru/about/index.html"), "<a href=\"../nowhere/\">x</a>");
    assert.throws(() => auditSite(env.DIST_DIR, env.SITE_URL), /nowhere/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("утренние тексты: заголовки новостей, предел X, экранирование Telegram", () => {
  const day = resolveDay(edition(), none);
  day.posts[day.stories[0].leads.ru].text = "Мост <b>открыт</b> & цел\nПодробности";
  const cfg = { site, sources, siteUrl: "https://reverb.example" };
  for (const lang of ["hy", "ru", "en"]) {
    const x = xPost(cfg, day, lang);
    assert.ok(xLength(x) <= 280, `${lang}: ${xLength(x)}`);
    assert.ok(x.includes(`https://reverb.example/${lang}/d/${yesterday}/`) && x.includes("•"));
  }
  const tg = telegramPost(cfg, day, "ru");
  assert.ok(tg.includes("Мост &lt;b&gt;открыт&lt;/b&gt; &amp; цел"));
  assert.match(tg, /4 источника|5 источников/);
  day.stats = { partial: true, failures: [{ key: "telegram:x" }], sources: { ok: 3, total: 4 } };
  assert.match(editorSummary(cfg, day), /Сбор неполный[\s\S]*telegram:x/);
  assert.ok(!/Обновлений/.test(editorSummary(cfg, day)), "у старых выпусков журнала нет");
  day.stats = { updates: { runs: 32, refused: {} } };
  assert.match(editorSummary(cfg, day), /Обновлений за сутки: 32, источники не отказывали/);
  day.stats = { updates: { runs: 32, refused: { telegram: 1, youtube: 5 } } };
  assert.match(editorSummary(cfg, day), /32\. Отказывали: YouTube — 5, Telegram — 1\./);
});

test("просмотр: только своя папка, понятные ответы, фильтры в адресе сохраняются", async () => {
  const dir = mkdtempSync(join(tmpdir(), "reverb-preview-"));
  const root = join(dir, "dist");
  mkdirSync(join(root, "ru"), { recursive: true });
  writeFileSync(join(root, "ru/index.html"), "Лента");
  writeFileSync(join(dir, "dist-secret"), "чужое");
  const server = createPreviewServer(root);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const redirect = await fetch(`${base}/ru?topics=culture`, { redirect: "manual" });
    assert.deepEqual([redirect.status, redirect.headers.get("location")], [308, "/ru/?topics=culture"]);
    assert.equal(await (await fetch(`${base}/ru/`)).text(), "Лента");
    assert.equal((await fetch(`${base}/%ZZ`)).status, 400);
    assert.equal((await fetch(`${base}/..%2Fdist-secret`)).status, 403);
    writeFileSync(join(root, "404.html"), "Нет");
    assert.equal((await fetch(`${base}/missing`)).status, 404);
  } finally { await new Promise((resolve) => server.close(resolve)); rmSync(dir, { recursive: true, force: true }); }
});

test("запуск не выложит чужие файлы и секреты", () => {
  const listed = execFileSync(process.execPath, ["scripts/bootstrap.mjs", "--check"], { encoding: "utf8", env: { ...process.env, GH_TOKEN: "" } });
  assert.match(listed, /Будет загружено файлов/);
  assert.doesNotMatch(listed, /operations|\.scratch|node_modules|dist\//);
  const ignore = readFileSync(".gitignore", "utf8");
  for (const rule of ["operations/", ".env", ".scratch/", "data/live.json"]) assert.ok(ignore.split("\n").includes(rule), rule);
  // Лишний файл останавливает запуск, а не уезжает в открытый репозиторий.
  const stray = "посторонний-файл-теста.txt";
  writeFileSync(stray, "x");
  try {
    const refused = spawnSync(process.execPath, ["scripts/bootstrap.mjs", "--check"], { encoding: "utf8" });
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /посторонние файлы — остановлено/);
  } finally { rmSync(stray, { force: true }); }
});

test("карточки: в кэше остаётся только то, что понадобилось последней сборке", async () => {
  const dir = mkdtempSync(join(tmpdir(), "reverb-cards-"));
  try {
    const card = (n) => cachedImage(dir, { n }, async () => Buffer.from(String(n)));
    await card(1);
    const kept = await card(2);
    dropUnused(dir, new Set([kept.name]));
    assert.deepEqual([(await card(2)).hit, (await card(1)).hit], [true, false]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("старые страницы: неделю есть у всех показанных постов, потом адрес открывает сюжет или итоги дня", () => {
  const dir = mkdtempSync(join(tmpdir(), "reverb-moved-"));
  const env = { ...process.env, DATA_DIR: join(dir, "data"), DIST_DIR: join(dir, "dist"), SITE_URL: "https://reverb.example/sub" };
  const old = addDays(todayIn("Asia/Yerevan"), -10);
  const make = (date, extra = []) => buildEdition({ posts: [...sampleDay(), ...extra].map((p) => ({ ...p, createdAt: p.createdAt.replace("2026-12-21", date) })), views: new Map(), publisherOf: sources.publisherOf, site, rules, date, window: dayWindow(date) });
  const facts = ["Абрикосы подешевели к зиме", "Библиотеке передали редкие рукописи", "Вертолёт доставил груз в горы", "Гончары показали кувшины", "Дождь размыл просёлок", "Ереванский хор едет во Францию", "Жюри выбрало лучший плакат", "Завод выпустил миллионную бутылку", "Ивы высадили вдоль канала", "Каток откроют у оперы", "Лыжники вышли на склон", "Мёд проверили лаборатории", "Нотный архив оцифровали", "Обсерватория ждёт комету", "Пекари соревнуются в Сисиане", "Рыбаки сдали улов", "Скрипку мастера вернули семье", "Театр кукол сменил афишу", "Утки зимуют на пруду", "Фонтан остановили до весны"];
  const words = post("alpha_ru", "Арман Абовян: мы не можем больше молчать о состоянии дорог в столице", { views: 10, reactions: [["👍", 8], ["👎", 12]] });
  const before = make(old, [...facts.map((text, i) => post(["alpha_ru", "delta_ru", "gamma_en", "beta_hy"][i % 4], `${text}\nДеталь ${i * 7 + 3}.`, { views: 60 + i, reactions: [["👍", 1]] })), words]);
  const recent = make(yesterday);
  const view = resolveDay(before, none, { page: site.topN, cap: site.maxPerAuthor });
  const second = (day) => { const story = day.stories.find((x) => x.members.length > 3); return [story.leads.ru, story.members.find((id) => id !== story.leads.ru && day.posts[id].lang === "ru")]; };
  const [lead, other] = second(view);
  const [far, removed] = view.stories.slice(site.topN).map((x) => x.leads.any).filter((id) => id !== words.id);
  const [, fresh] = second(resolveDay(recent, none));
  assert.ok(lead && other && far && removed && fresh);
  const page = (date, id) => join(env.DIST_DIR, `ru/p/${date}/${id}/index.html`);
  const read = (date, id) => readFileSync(page(date, id), "utf8");
  try {
    mkdirSync(env.DATA_DIR);
    saveDay(env.DATA_DIR, before);
    saveDay(env.DATA_DIR, recent);
    writeFileSync(join(env.DATA_DIR, "pages.json"), JSON.stringify({ [old]: [lead, other, far, removed, words.id].map((id) => `ru/${id}`), [yesterday]: [`ru/${fresh}`] }));
    writeFileSync(join(env.DATA_DIR, "hidden.json"), JSON.stringify({ tweets: [removed] }));
    const result = spawnSync(process.execPath, ["scripts/build.mjs", "--no-cards"], { env, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(read(yesterday, fresh), /story-page/, "свежая ссылка открывает саму страницу");
    assert.match(read(old, lead), /story-page/, "главный сюжет дня остаётся");
    assert.match(read(old, words.id), /story-page[\s\S]*data-stance-of/, "мнение дня остаётся вместе с вопросом «за или против»");
    assert.match(read(old, other), new RegExp(`http-equiv="refresh" content="0; url=\\.\\./${lead}/"`), "другой пост главного сюжета → страница сюжета");
    assert.match(read(old, far), new RegExp(`content="0; url=\\.\\./\\.\\./\\.\\./d/${old}/#post-${far}"`), "остальные → итоги дня на этом посте");
    assert.ok(read(old, far).length < 1500);
    assert.match(read(old, far), /<meta name="referrer" content="no-referrer">/, "пришедшего по старой ссылке счётчик засчитает как визит");
    assert.ok(!existsSync(page(old, removed)), "скрытое редактором не остаётся и здесь");
    const known = JSON.parse(readFileSync(join(env.DIST_DIR, `data/${old}.json`), "utf8")).pages.ru;
    assert.deepEqual([lead, words.id, other, far].map((id) => known.includes(id)), [true, true, false, false], "лента не обещает страниц, которых нет");
    const good = read(old, far);
    for (const [from, to] of [[`/d/${old}/`, "/d/2020-01-01/"], [`#post-${far}`, "#post-tg_nobody_1"]]) {
      writeFileSync(page(old, far), good.replaceAll(from, to));
      assert.throws(() => auditSite(env.DIST_DIR, env.SITE_URL), /2020-01-01|tg_nobody_1/);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
