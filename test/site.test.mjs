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
import { rules, sampleDay, site, sources } from "./fixture.mjs";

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
