import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isAd } from "../src/ads.mjs";
import { computeVoices, dailyAuthors, firstVoices, leadOf, loadDays, loadHidden, resolveDay } from "../src/data.mjs";
import { isFuller, loadPages, rememberPages, saveDay } from "../src/day-store.mjs";
import { buildEdition, excerpt } from "../src/edition.mjs";
import { arrange } from "../src/feed.mjs";
import { echoShare, engagement, freshness, quantiles, scorePosts, storyScore } from "../src/scoring.mjs";
import { expandSources } from "../src/sources.mjs";
import { baseForm, focusNames, groupStories, soundKey } from "../src/stories.mjs";
import { topicsOf } from "../src/topics.mjs";
import { post, rules, sampleDay, site, sources } from "./fixture.mjs";

const window = { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") };
const none = { tweets: new Set(), authors: new Set() };
const build = (posts, options = {}) => buildEdition({ posts, views: new Map(), publisherOf: sources.publisherOf, site, rules, date: "2026-12-21", window, now: Date.parse("2026-12-22T04:00:00Z"), ...options });
const bridge = (day) => day.stories.find((s) => s.members.length >= 5);

test("имя звучит одинаково на трёх письменностях, а похожие имена не путаются", () => {
  for (const same of [["Ջորկաեֆ", "Джоркаефф", "Djorkaeff"], ["Քոչարյանի", "Кочаряну", "Kocharyan"], ["Զվարթնոց", "Звартноца", "Zvartnots"], ["Թրամփը", "Трампом", "Trump"], ["Վարդանյանը", "Варданян", "Vardanyan"]]) {
    assert.equal(new Set(same.map(soundKey)).size, 1, same.join(" "));
  }
  assert.notEqual(soundKey("Карен"), soundKey("Ուկրաինա"));
  assert.notEqual(soundKey("Армен"), soundKey("Ռոմանոս"));
});

test("сюжет собирает одно событие на трёх языках и не затягивает чужое", () => {
  const posts = sampleDay();
  const { group, center } = groupStories(posts);
  const id = (i) => group.get(posts[i].id);
  for (const i of [1, 2, 3, 4, 5]) assert.equal(id(i), id(0), posts[i].text.slice(0, 40));
  assert.notEqual(id(6), id(0));
  assert.notEqual(id(7), id(0));
  assert.ok([...center.values()].every((c) => c >= 0 && c <= 1.0001));
  // Общая только известная фамилия — это не одно событие.
  const names = groupStories([post("alpha_ru", "Пашинян открыл школу в Капане и поговорил с учителями о зарплатах"), post("beta_hy", "Փաշինյանը հանդիպել է Ֆրանսիայի դեսպանի հետ և քննարկել անվտանգության հարցեր"), ...posts.slice(8)]).group;
  assert.equal(new Set([...names.values()].slice(0, 2)).size, 2);
});

test("имена дня: словарная форма, без личных имён и обычных слов", () => {
  assert.equal(baseForm(new Map([["Քոչարյանի", 9], ["Քոչարյանը", 6], ["Քոչարյան", 1]]), "hy"), "Քոչարյան");
  assert.equal(baseForm(new Map([["Кочаряна", 9], ["Кочаряну", 5], ["Кочарян", 4]]), "ru"), "Кочарян");
  assert.equal(baseForm(new Map([["Захарова", 5], ["Захарову", 2], ["Захаровой", 2]]), "ru"), "Захарова");
  const posts = ["Роберт Мелконян", "Роберта Мелконяна", "Роберт Мелконян"].map((n, i) => post("alpha_ru", `Сегодня ${n} выступил в суде номер ${i}. Сегодня же прошёл митинг.`));
  assert.deepEqual(focusNames(posts).map((f) => f.forms.ru), ["Мелконян"]);
});

test("темы: «քաղաքական» — политика, а не город; «electricity» — не city", () => {
  const topic = (text, extra = {}) => topicsOf({ text, ...extra });
  assert.deepEqual(topic("Քաղաքական ուժերը քննարկեցին օրինագիծը խորհրդարանում"), ["politics"]);
  assert.ok(!topic("The match of electricity prices").includes("city"));
  assert.deepEqual(topic("Сборная выиграла матч чемпионата по футболу"), ["sport"]);
  assert.ok(topic("Երկրաշարժ Վանում, տուժածներ չկան").includes("incidents"));
  assert.deepEqual(topic("Просто хорошее утро, друзья"), ["other"]);
  assert.deepEqual(topic("Не город", { topics: ["culture", "выдумка"] }), ["culture"]);
});

test("реклама с пометкой не проходит, новость о рекламе проходит", () => {
  for (const text of ["#реклама Новая коллекция", "Скидки!\nРеклама. ООО «Ромашка»\nerid: 2Vt", "Промокод NEW на доставку", "Ставки в 1xBet", "#գովազդ նոր ապրանք"]) assert.ok(isAd({ text }), text);
  for (const text of ["Фракция внесла закон о рекламе", "Власти ограничат рекламные щиты", "Акционеры собрались"]) assert.ok(!isAd({ text }), text);
});

test("рейтинг: площадки сравниваются отдельно, неизвестное — не ноль", () => {
  const q = quantiles([1, 2, 3, 4], 0);
  assert.deepEqual([q(1), q(4), q(9)], [0.125, 0.875, 1]);
  assert.ok(quantiles([1, 2, 3])(3) < quantiles(Array.from({ length: 300 }, (_, i) => i))(299), "лучший из трёх — ещё не событие");
  const posts = [...Array.from({ length: 30 }, (_, i) => post("alpha_ru", "т", { views: 100 * (i + 1), reactions: [["👍", i + 1]] })), post("UC", "в", { platform: "youtube", id: "bestofone00", views: 5e6, reactions: [], metrics: { likes: 9e4, reposts: null, quotes: null, replies: null, views: 5e6 } })];
  const s = scorePosts(posts);
  assert.ok(s.get(posts[29].id).base > s.get("yt_bestofone00").base, "миллионы YouTube не забивают Telegram");
  assert.equal(engagement({ likes: null, reposts: null, quotes: null, replies: null }), null);
  assert.equal(engagement({ likes: 10, reposts: 2, quotes: 1, replies: 3 }), 19);
  const muted = { ...posts[29], id: "muted", metrics: { ...posts[29].metrics, likes: null } };
  const both = scorePosts([...posts, muted]);
  assert.ok(both.get("muted").base < both.get(posts[29].id).base && both.get("muted").base > 0.5, "выключенные реакции — ни награда, ни наказание");
});

test("эхо растёт с числом независимых издателей, но не заменяет заметность", () => {
  assert.equal(echoShare(0), 0);
  assert.ok(echoShare(3) > echoShare(1) && echoShare(100) < 1);
  assert.ok(storyScore(0.9, 0) > storyScore(0.4, 5));
  assert.equal(storyScore(0.5, 0, false), storyScore(0.5, 0) * 0.8);
});

test("выпуск: язык читателя, один голос на издателя, анонимы без голоса", () => {
  const raw = build(sampleDay());
  const day = resolveDay(raw, none);
  const story = bridge(day);
  assert.equal(day.stories[0].id, story.id, "событие с эхом — на первом месте");
  assert.equal(story.members.length, 6);
  assert.equal(story.voices, 4, "две площадки «Альфы» — один голос, «Призрак» голоса не имеет");
  assert.equal(leadOf(day, story, "ru").lang, "ru");
  assert.equal(leadOf(day, story, "hy").lang, "hy");
  assert.equal(leadOf(day, story, "en").lang, "en");
  assert.equal(leadOf(day, story, "ru").author.anonymous, undefined, "сюжет представляет тот, кто себя называет");
  assert.equal(day.posts[story.first].author.org, "alpha", "первым считается голос, а не безымянный канал");
  assert.equal(story.rank, 1);
  assert.equal(JSON.stringify(raw).includes("channelId"), false);
});

test("сюжет одних анонимов теряет пятую часть балла и не считается эхом", () => {
  const text = "Таинственный груз прибыл в аэропорт Ширак ночью под охраной, пишет Седракян";
  const day = resolveDay(build([post("ghost_ru", text, { views: 9000 }), post("shade_ru", `${text} сегодня`, { views: 8000 }), ...sampleDay().slice(8)]), none);
  const story = day.stories.find((s) => s.members.length === 2);
  assert.deepEqual([story.voices, story.others], [0, 0]);
  const base = Math.max(...story.members.map((id) => day.posts[id].base));
  assert.equal(story.score, Number((70 * base * 0.8).toFixed(1)));
});

test("лента «сейчас»: свежее важнее, но не больше чем на четверть; в итогах дня возраст не учитывается", () => {
  assert.deepEqual([0, 6, 15, 24, 90].map(freshness), [1, 1, 0.875, 0.75, 0.75]);
  const posts = sampleDay();
  const older = resolveDay(build(posts), none);
  const later = Date.parse("2026-12-22T06:00:00Z");
  const live = resolveDay(build(posts, { live: true, now: later, window: { start: later - 48 * 36e5, end: later } }), none);
  const same = (day) => bridge(day).score;
  assert.ok(same(live) < same(older) && same(live) >= Number((same(older) * 0.75).toFixed(1)) - 0.1);
  // Обсуждение продолжается — сюжет не стареет.
  const again = [...posts, ...Array.from({ length: 8 }, (_, i) => post("gamma_en", `Melkonyan bridge in Gyumri reopens, 740 million drams, mayor Vardanyan, update ${i + 1}`, { at: "2026-12-22T05:30:00Z", views: 100 }))];
  const fresh = resolveDay(build(again, { live: true, now: later, window: { start: later - 48 * 36e5, end: later } }), none);
  assert.ok(bridge(fresh).members.length > 6 && bridge(fresh).score > same(live));
});

test("отсев: реклама, пустые посты, чужой день, незнакомцы из поиска; пересылка не ведёт сюжет", () => {
  const stranger = { ...post("nobody", "Очень громкое заявление частного лица о соседях"), platform: "x", author: { handle: "nobody", name: "N", followers: 40 } };
  const forward = post("delta_ru", sampleDay()[0].text, { isRetweet: true, forwardedFrom: { url: "https://t.me/alpha_ru/1", name: "Альфа" }, views: 99999 });
  const raw = build([...sampleDay(), forward, stranger, post("alpha_ru", "#реклама Купите что-нибудь прямо сейчас"), post("alpha_ru", "🔥🔥 https://t.me/x"), post("alpha_ru", "Новость из прошлого дня, которая не должна попасть", { at: "2026-12-19T10:00:00Z" })]);
  assert.deepEqual([raw.stats.dropped.ads, raw.stats.dropped.empty, raw.stats.dropped.stranger], [1, 1, 1]);
  const day = resolveDay(raw, none);
  assert.ok(day.stories.every((s) => Object.values(s.leads).every((id) => !day.posts[id].forward)));
  assert.ok(!Object.values(day.posts).some((p) => p.createdAt.startsWith("2026-12-19")));
});

test("длинный пост показан началом, целыми предложениями; ссылка — только на сайт издателя", () => {
  const long = "Первое предложение о мосте. ".repeat(40);
  const cut = excerpt(long, 420);
  assert.ok(cut.cut && cut.text.length <= 420 && cut.text.endsWith("."));
  assert.equal(excerpt("Коротко", 420).cut, false);
  const day = resolveDay(build([post("alpha_ru", "Материал о дорогах области вышел сегодня утром https://news.alpha.example/1"), post("delta_ru", "Наш турнир прошёл отлично, спасибо всем болельщикам", { link: "https://casino.example/win" })]), none);
  assert.deepEqual(Object.values(day.posts).map((p) => p.link || null).sort(), ["https://news.alpha.example/1", null].sort());
});

test("порядок: не больше двух от издателя и трёх об одном имени на странице, никто не теряется", () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ i, org: i < 6 ? "a" : `o${i}`, name: i % 2 ? "x" : null }));
  const out = arrange(items, { org: (s) => s.org, focus: (s) => s.name, page: 6, cap: 2, focusCap: 2 });
  assert.equal(out.length, 12);
  assert.equal(new Set(out).size, 12);
  assert.ok(out.slice(0, 6).filter((s) => s.org === "a").length <= 2);
  assert.ok(out.slice(0, 6).filter((s) => s.name === "x").length <= 2);
});

test("скрытие действует сразу: пост, канал и целый издатель; места пересчитываются", () => {
  const raw = build(sampleDay());
  const before = resolveDay(raw, none);
  const lead = leadOf(before, bridge(before), "ru").id;
  const noPost = resolveDay(raw, { tweets: new Set([lead]), authors: new Set() });
  assert.ok(!noPost.posts[lead] && leadOf(noPost, bridge(noPost), "ru").id !== lead);
  const noOrg = resolveDay(raw, { tweets: new Set(), authors: new Set(["alpha"]) });
  assert.ok(Object.values(noOrg.posts).every((p) => p.author.org !== "alpha"));
  assert.equal(noOrg.stories.find((s) => s.members.length === 4).voices, 3, "остались «Бета», «Гамма» и «Дельта»");
  assert.deepEqual(noOrg.stories.map((s) => s.rank), noOrg.stories.map((_, i) => i + 1));
});

test("авторы дня считаются по всем постам, «раньше других» — только по подхваченным сюжетам", () => {
  const day = resolveDay(build(sampleDay()), none);
  assert.equal(dailyAuthors(day)[0].org, "alpha");
  assert.deepEqual(firstVoices(day).map((f) => [f.org, f.first]), [["alpha", 1]]);
  const { voices, known } = computeVoices([day], "2026-12-21", 7);
  assert.equal(known, 1);
  assert.equal(voices[0].presence.length, 7);
});

test("хранение: неполный сбор не затирает полный, битый файл не молчит, страницы помнятся", () => {
  const dir = mkdtempSync(join(tmpdir(), "reverb-store-"));
  try {
    const day = build(sampleDay());
    saveDay(dir, day);
    const file = join(dir, "days/2026-12-21.json");
    const saved = readFileSync(file, "utf8");
    assert.throws(() => saveDay(dir, { ...day, stats: { partial: true } }), /предыдущий полный выпуск сохранён/);
    assert.throws(() => saveDay(dir, { ...day, stories: [] }), /пустой выпуск/);
    // Поздний сбор беднее: ленты уже вытеснили вчерашнее. Полный день им не заменяем.
    assert.equal(isFuller({ stats: { candidates: 2942 } }, { stats: { candidates: 2282 } }), true);
    assert.equal(isFuller({ stats: { candidates: 2300 } }, { stats: { candidates: 2282 } }), false, "почти столько же — берём свежие реакции");
    assert.equal(isFuller(null, { stats: { candidates: 5 } }), false);
    assert.equal(readFileSync(file, "utf8"), saved);
    assert.deepEqual(readdirSync(join(dir, "days")), ["2026-12-21.json"]);
    assert.equal(loadDays(dir).length, 1);
    writeFileSync(file, saved.slice(0, 500));
    assert.throws(() => loadDays(dir), /Не удалось прочитать JSON/);
    writeFileSync(join(dir, "hidden.json"), "{\"authors\": \"не список\"}");
    assert.throws(() => loadHidden(dir), /Повреждён список скрытий/);
    rememberPages(dir, [["2026-12-21", "ru/a"], ["2026-12-21", "ru/a"], ["2026-10-01", "ru/old"]], "2026-11-01");
    assert.deepEqual(loadPages(dir), { "2026-12-21": ["ru/a"] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("реестр источников: повторы и опечатки останавливают запуск", () => {
  const one = { id: "a", name: "A", group: "media", telegram: "chan_a" };
  assert.throws(() => expandSources({ publishers: [one, { ...one, id: "b" }] }), /уже есть у a/);
  assert.throws(() => expandSources({ publishers: [{ ...one, group: "меди" }] }), /неизвестный раздел/);
  assert.throws(() => expandSources({ publishers: [{ ...one, topic: "спорт" }] }), /неизвестная тема/);
});
