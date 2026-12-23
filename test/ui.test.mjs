import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundle } from "../src/bundle.mjs";
import { resolveDay } from "../src/data.mjs";
import { buildEdition } from "../src/edition.mjs";
import { EMPTY, filterSearch, readFilters } from "../src/feed.mjs";
import { ABOUT, FEED_TEXT, GROUP_TEXT, SOURCE_RULES, allTexts, cardTexts } from "../src/i18n.mjs";
import { toString } from "../src/lib/html.mjs";
import { disagreement, echoLine, extLink, gainOf, risingStories, storyCard, useSprite, verdict, voicesOf } from "../src/ui/story.mjs";
import { packDay, selectStories, unpackDay } from "../src/ui/view.mjs";
import { post, rules, sampleDay, site, sources } from "./fixture.mjs";

const raw = (posts) => buildEdition({ posts, views: new Map(), publisherOf: sources.publisherOf, site, rules, date: "2026-12-21", window: { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") }, now: Date.parse("2026-12-22T04:00:00Z") });
const none = { tweets: new Set(), authors: new Set() };
const day = resolveDay(raw(sampleDay()), none);
const bridge = day.stories[0];
const ui = (lang) => ({ lang, tz: "Asia/Yerevan", reference: "2026-12-21", t: (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), cardTexts(lang)[key]), pageHref: () => "p/", shareUrl: (p) => `https://reverb.example/${p.id}`, cardImage: () => "og.png" });
useSprite("icons.svg");

test("переводы полны на трёх языках, подстановки совпадают", () => {
  const holes = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const table of [allTexts, (l) => FEED_TEXT[l], (l) => GROUP_TEXT[l]]) for (const lang of ["hy", "en"]) {
    assert.deepEqual(Object.keys(table(lang)).sort(), Object.keys(table("ru")).sort());
    for (const key of Object.keys(table("ru"))) { assert.equal(holes(table(lang)[key]), holes(table("ru")[key]), `${lang}.${key}`); assert.ok(table(lang)[key], `${lang}.${key}`); }
  }
  for (const lang of ["hy", "en"]) { assert.equal(ABOUT[lang].sections.length, ABOUT.ru.sections.length); assert.equal(SOURCE_RULES[lang].length, SOURCE_RULES.ru.length); assert.equal(holes(ABOUT[lang].example), holes(ABOUT.ru.example)); }
});

test("карточка: текст поста не становится разметкой, опасные адреса обезврежены", () => {
  const evil = post("alpha_ru", "Новость <img src=x onerror=alert(1)> \"кавычки\" & 'апострофы' в заголовке\n</article><script>alert(2)</script> продолжение", { media: [{ type: "photo", url: "https://cdn.example/a.jpg\" onload=\"x", width: "10\" onload=\"y", height: 5 }] });
  evil.url = "javascript:alert(3)";
  const d = resolveDay(raw([evil]), none);
  const card = toString(storyCard(ui("ru"), d, d.stories[0], { rank: 1, lead: d.posts[evil.id] }));
  assert.doesNotMatch(card, /<script|<img src=x|onload="|javascript:/);
  assert.match(card, /&lt;img src=x/);
  assert.equal(extLink("data:text/html,x").s.startsWith('href="#"'), true);
});

test("линия эха: точка на источник, первая отмечена, подпись для чтения с экрана", () => {
  const voices = voicesOf(day, bridge);
  assert.equal(voices.length, 5);
  assert.equal(voices[0].best.author.org, "ghost");
  const svg = toString(echoLine(ui("ru"), day, voices));
  assert.equal((svg.match(/<circle/g) || []).length, voices.length + 1);
  assert.match(svg, /aria-label="5 источников: с 09:00 до 11:10/);
  assert.equal(echoLine(ui("ru"), day, voices.slice(0, 1)), "");
});

test("«читатели разошлись» — только при одобрении против неодобрения", () => {
  const mood = (top) => verdict({ top: top.map(([emoji, share]) => ({ emoji, share })) });
  assert.deepEqual(mood([["👍", 0.5], ["❤", 0.3], ["👎", 0.2]]), { side: "for", share: 0.8, emoji: "👍" });
  assert.equal(mood([["👎", 0.5], ["💩", 0.3]]).side, "against");
  assert.equal(mood([["😢", 0.9], ["👎", 0.1]]), null, "печаль — не оценка");
  assert.equal(mood([["👍", 0.5], ["👎", 0.5]]), null);
  const [one, other] = disagreement(day, bridge);
  assert.deepEqual([one.author.org, one.verdict.side, other.author.org, other.verdict.side], ["alpha", "for", "beta", "against"]);
  const angry = resolveDay(raw(["alpha_ru", "delta_ru"].map((h, i) => post(h, `Налог на жильё вырастет вдвое, решил совет в Капане ${i}`, { reactions: [[i ? "💩" : "👎", 90]] }))), none);
  assert.equal(disagreement(angry, angry.stories[0]), null, "👎 и 💩 — это согласие");
});

test("браузер получает ту же ленту, что и сборка", () => {
  const copy = unpackDay(JSON.parse(JSON.stringify(packDay(day))));
  for (const lang of ["hy", "ru", "en"]) {
    const render = (d) => selectStories(d, EMPTY, lang).map(({ story, lead }, i) => toString(storyCard(ui(lang), d, story, { rank: i + 1, lead })));
    assert.deepEqual(render(copy), render(day));
  }
  assert.throws(() => unpackDay({ version: 3 }), /Invalid feed/);
});

test("фильтры: сюжет находится по любому своему посту и показывается именно им", () => {
  const select = (extra, lang = "ru") => selectStories(day, { ...EMPTY, ...extra }, lang);
  assert.equal(select({ source: "gamma" }).find((f) => f.story.id === bridge.id).lead.author.org, "gamma");
  assert.ok(select({ language: "hy" }).every((f) => f.lead.lang === "hy"));
  assert.deepEqual(select({ platforms: ["youtube"] }).map((f) => f.lead.id), ["yt_abcdefghijk"]);
  assert.ok(select({ topics: ["sport"] }).some((f) => f.lead.text.includes("шахматам")));
  assert.ok(select({ query: "melkonyan bridge" }).length === 1);
  assert.equal(select({ query: "такогоздесьнет" }).length, 0);
  const latest = select({ sort: "latest" }).map((f) => f.lead.createdAt);
  assert.deepEqual(latest, [...latest].sort().reverse());
  // Смена языка интерфейса ничего не прячет.
  assert.equal(select({}, "hy").length, select({}, "en").length);
});

test("фильтры в адресе: туда и обратно, мусор отбрасывается", () => {
  const f = { topics: ["culture", "sport"], platforms: ["youtube"], language: "hy", sort: "latest", query: "мост & море", name: "*vnsn", source: "alpha" };
  assert.deepEqual(readFilters(`?${filterSearch(f)}`), f);
  assert.deepEqual(readFilters("?topics=<script>,sport,sport&platforms=vk&language=xx&sort=bad&name=<b>&source=../x"), { ...EMPTY, topics: ["sport"] });
  assert.equal(filterSearch(EMPTY), "");
});

test("сборщик модулей: порядок зависимостей и запрет одинаковых имён", () => {
  assert.doesNotThrow(() => new Function(bundle("assets/app.js")));
  assert.doesNotMatch(bundle("assets/app.js"), /^(?:import|export) /m);
  const dir = mkdtempSync(join(tmpdir(), "reverb-bundle-"));
  try {
    writeFileSync(join(dir, "a.mjs"), "export const same = 1;\n");
    writeFileSync(join(dir, "b.mjs"), "import { same } from \"./a.mjs\";\nconst other = same;\n");
    assert.ok(bundle(join(dir, "b.mjs")).indexOf("same = 1") < bundle(join(dir, "b.mjs")).indexOf("other = same"));
    writeFileSync(join(dir, "c.mjs"), "import { same } from \"./a.mjs\";\nconst same = 2;\n");
    assert.throws(() => bundle(join(dir, "c.mjs")), /объявлено дважды/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const liveAt = (time) => {
  const now = Date.parse("2026-12-21T23:00:00Z");
  const whole = resolveDay(buildEdition({ posts: sampleDay(), views: new Map(), publisherOf: sources.publisherOf, site, rules, date: "2026-12-21", window: { start: now - 864e5, end: now }, live: true, now }), none);
  return { ...whole, generatedAt: `2026-12-21T${time}:00Z` };
};
const cardOf = (d, story, lang = "ru") => toString(storyCard(ui(lang), d, story, { rank: 1, lead: d.posts[story.leads[lang] || story.leads.any] }));

test("пометки: сколько источников добавилось за два часа, что вошло недавно — одинаково на сайте и в браузере", () => {
  const live = liveAt("07:30");
  const story = live.stories.find((x) => x.members.length > 3);
  assert.equal(gainOf(live, story), 4, "канал без указанного автора не считаем");
  assert.match(cardOf(live, story), /class="mark up"[^>]*>.*?\+4 источника за 2 часа/s);
  assert.ok(!/Новое в ленте/.test(cardOf(live, story)));
  story.isNew = true;
  const client = unpackDay(JSON.parse(JSON.stringify(packDay(live))));
  const same = client.stories.find((x) => x.id === story.id);
  assert.match(cardOf(client, same), /Новое в ленте/);
  assert.equal(cardOf(client, same), cardOf(live, story));
  const later = liveAt("12:00");
  assert.equal(gainOf(later, later.stories.find((x) => x.members.length > 3)), 0, "о событии больше не пишут");
  assert.equal(gainOf(day, bridge), 0, "в архиве пометок нет");
  assert.ok(!/class="marks"|echo-one/.test(cardOf(day, bridge)));
});

test("пока один источник: о новости — да, о словах самого человека или ведомства — нет", () => {
  const live = liveAt("23:00");
  const lone = live.stories.find((x) => x.members.length === 1);
  assert.match(cardOf(live, lone), /Пока один источник/);
  const lead = live.posts[lone.leads.any];
  lead.author = { ...lead.author, group: "gov" };
  assert.ok(!/Пока один источник/.test(cardOf(live, lone)));
});

test("набирает сейчас: быстрее всего подхватывают, первая тройка не повторяется, одно имя — один раз", () => {
  const live = liveAt("07:30");
  const big = live.stories.find((x) => x.members.length > 3);
  const quiet = live.stories.filter((x) => x !== big);
  const row = (...stories) => ({ ...live, stories: [...quiet, ...quiet, ...quiet].slice(0, 3).concat(stories).map((x, i) => ({ ...x, rank: i + 1 })) });
  assert.deepEqual(risingStories(row({ ...big, focus: null })).map((r) => r.gain), [4]);
  assert.equal(risingStories({ ...live, stories: [{ ...big, rank: 1 }] }).length, 0);
  assert.equal(risingStories(row({ ...big, focus: "x" }, { ...big, focus: "x" }, { ...big, focus: "y" })).length, 2);
});
