// Сайты через RSS, память сборщика, связь переводов и чтение не на своём языке.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectOpen } from "../src/collect.mjs";
import { leadOf, resolveDay } from "../src/data.mjs";
import { buildEdition, twinOf } from "../src/edition.mjs";
import { cardTexts } from "../src/i18n.mjs";
import { titleDay } from "../src/lib/dates.mjs";
import { toString } from "../src/lib/html.mjs";
import { cleanLink, createRssClient, feedHandle, lighter, normalizeArticle, parseFeed, parseIcon } from "../src/provider/rss.mjs";
import { loadRecent, noteRun, noteTop, recall, refusals, saveRecent } from "../src/recent.mjs";
import { expandSources } from "../src/sources.mjs";
import { features, groupStories, soundKey } from "../src/stories.mjs";
import { latin, oneLine, splitHeadline } from "../src/text.mjs";
import { nameOf, storyCard, translateLink, useSprite } from "../src/ui/story.mjs";
import { packDay, selectStories, unpackDay } from "../src/ui/view.mjs";
import { EMPTY } from "../src/feed.mjs";
import { post, rules, sampleDay, site } from "./fixture.mjs";

const HOUR = 36e5;
const NOW = Date.parse("2026-12-21T20:00:00Z");
const window = { start: Date.parse("2026-12-20T20:00:00Z"), end: NOW };
const item = (slug, title, at, rest = "") => `<item><title>${title}</title><link>https://alpha.example/en/${slug}?utm_source=rss&#038;utm_medium=rss</link><pubDate>${new Date(at).toUTCString()}</pubDate>${rest}</item>`;
const feed = (items, extra = "") => `<?xml version="1.0"?><rss><channel><title>Alpha &amp; Test</title><link>https://alpha.example</link>${extra}${items.join("")}</channel></rss>`;
const sources = expandSources({ publishers: [
  { id: "alpha", name: "Ալֆա", ru: "Альфа", en: "Alpha", group: "media", site: "alpha.example", telegram: "alpha_ru", rss: ["https://www.alpha.example/en/feed/", "https://alpha.example/hy/rss"], twins: true },
  { id: "beta", name: "Beta", group: "diaspora", site: "beta.example", rss: "https://beta.example/feed" },
  { id: "gamma", name: "Гамма", group: "media", telegram: "gamma_ru" },
  { id: "delta", name: "Дельта", group: "media", telegram: "delta_hy" },
], rules });
const article = (org, handle, slug, text, at) => { const [title, ...body] = text.split("\n"); return normalizeArticle({ url: `https://${handle}/${slug}`, title, body: body.join("\n"), createdAt: at, image: null }, { org, handle, name: sources.publishers.find((p) => p.id === org)?.name || org }); };

test("лента сайта: заголовок, начало и картинка; служебный хвост и повтор заголовка уходят", () => {
  const body = `<description><![CDATA[<p><a href="https://alpha.example">Alpha &amp; Test</a><br /> <a href="#">Bridge reopens in Gyumri</a></p><p>The mayor&#8217;s office said so. [&#8230;]</p><p>The post <a href="#">Bridge reopens in Gyumri</a> appeared first on <a href="#">Alpha</a>.</p>]]></description><media:content url="https://alpha.example/a.jpg" medium="image" width="900" height="506"/>`;
  const escaped = `<description>&lt;p&gt;&lt;img width="1" height="1" src="https://pixel.example/p.png"&gt;&lt;img width="800" src="https://alpha.example/b.webp"&gt;Second story text&lt;/p&gt;</description>`;
  const { channel, items } = parseFeed(feed([item("1", "<![CDATA[ Bridge reopens in Gyumri ]]>", NOW - HOUR, body), item("2", "It&#8217;s a second story", NOW - 2 * HOUR, escaped), "<item><title>Без даты</title><link>https://alpha.example/3</link></item>"], "<generator>https://wordpress.org/?v=7</generator>"));
  assert.equal(channel.title, "Alpha & Test");
  assert.equal(channel.wordpress, true);
  assert.equal(items.length, 2);
  assert.deepEqual({ ...items[0], createdAt: undefined }, { url: "https://alpha.example/en/1", title: "Bridge reopens in Gyumri", body: "The mayor’s office said so.", createdAt: undefined, image: { url: "https://alpha.example/a.jpg", width: 900, height: 506 } });
  assert.deepEqual([items[1].title, items[1].body, items[1].image.url], ["It’s a second story", "Second story text", "https://alpha.example/b.webp"]);
  const a = normalizeArticle(items[0], sources.webFeeds[0]);
  assert.deepEqual(a.metrics, { likes: null, reposts: null, quotes: null, replies: null, views: null });
  assert.match(a.id, /^web_alpha_[0-9a-f]{12}$/);
  assert.equal(sources.publisherOf(a).id, "alpha");
});

test("адреса лент и статей: раздел языка, метки рассылки, лёгкие картинки", () => {
  assert.deepEqual(["https://news.am/eng/rss/", "https://armenianweekly.com/feed/", "https://www.pan.am/en/feed/", "https://hetq.am/hy/rss"].map(feedHandle), ["news.am/eng", "armenianweekly.com", "pan.am/en", "hetq.am/hy"]);
  assert.equal(cleanLink("https://a.example/x/?utm_source=rss&amp;id=7#top"), "https://a.example/x/?id=7");
  assert.equal(cleanLink("javascript:alert(1)"), null);
  assert.equal(lighter("https://news.am/storage/media/26/12/21/a.webp"), "https://news.am/resized/480/storage/media/26/12/21/a.webp");
  assert.equal(lighter("https://other.example/storage/media/a.webp"), "https://other.example/storage/media/a.webp");
  assert.equal(parseIcon('<link rel="icon" href="/f.ico"><link rel="apple-touch-icon" href="/apple.png">', "https://a.example/en/"), "https://a.example/apple.png");
  assert.equal(parseIcon('<link rel="icon" sizes="32x32" href="/s.png">', "https://a.example/"), null, "мелкий значок размыт — лучше буква");
  assert.throws(() => expandSources({ publishers: [{ id: "x", name: "X", group: "media", rss: "a.example/feed" }] }), /полный адрес ленты/);
});

test("сайт: читает продолжение ленты до начала дня, пустая лента — ошибка источника", async () => {
  const asked = [];
  const pages = { 1: feed([item("a", "Evening story about the bridge", NOW - HOUR), item("b", "Noon story about the bridge", NOW - 8 * HOUR)], "<generator>https://wordpress.org/?v=7</generator>"), 2: feed([item("c", "Morning story about the bridge", NOW - 12 * HOUR), item("d", "Yesterday story about the bridge", NOW - 30 * HOUR)]) };
  const client = createRssClient({ pauseMs: 0, fetchImpl: async (url, { headers }) => { assert.doesNotMatch(headers["user-agent"], /reverb|@/i, "без имени проекта и почты"); const n = new URL(url).searchParams.get("paged") || "1"; asked.push(n); return new Response(pages[n]); } });
  const { posts, complete, since } = await client.feedPosts(sources.webFeeds[0], window);
  assert.deepEqual([asked, posts.length, complete], [["1", "2"], 3, true]);
  assert.equal(since, NOW - 12 * HOUR, "самую старую запись не считаем: она может быть закреплена");
  await assert.rejects(() => createRssClient({ fetchImpl: async () => new Response("<rss></rss>") }).feedPosts(sources.webFeeds[0], window), /нет статей/);
  const moved = createRssClient({ fetchImpl: async (url) => new Response(url.endsWith("/home/") ? '<link rel="apple-touch-icon" href="/i.png">' + " ".repeat(2000) : `<meta http-equiv="refresh" content="0;url='/home/'">`) });
  assert.equal(await moved.icon({ handle: "alpha.example/en" }), "https://alpha.example/i.png");
});

test("сбор: сайт берёт аватар издателя, а его сбой не мешает остальным", async () => {
  const stub = (posts) => ({ posts, info: { title: "т", avatar: "https://cdn.example/face.jpg", description: "" }, views: [], complete: true });
  const telegram = { stats: {}, channelPosts: async ({ username }) => stub([post(username, "Текст")]) };
  const youtube = { stats: {} };
  const seen = [];
  const web = { stats: {}, icon: async () => "https://beta.example/icon.png", feedPosts: async (f) => { seen.push([f.handle, f.avatar]); if (f.handle.endsWith("/hy")) throw new Error("HTTP 403"); return { ...stub([]), since: 5 }; } };
  const profiles = { "telegram:alpha_ru": { avatar: "https://cdn.example/old.jpg", at: new Date().toISOString() } };
  const { report } = await collectOpen({ sources, window, profiles, telegram, youtube, web, secondTryMs: 0 });
  let shaky = 0;
  const twice = await collectOpen({ sources, window, profiles, telegram, youtube, web: { ...web, feedPosts: async () => { if (++shaky === 1) throw new Error("HTTP 503"); return stub([]); } }, secondTryMs: 0 });
  assert.equal(twice.report.filter((r) => !r.ok).length, 0, "со второй попытки ответили все");
  let knocks = 0;
  const many = expandSources({ publishers: Array.from({ length: 9 }, (_, i) => ({ id: `site${i}`, name: `S${i}`, group: "media", rss: `https://s${i}.example/feed` })), rules });
  const outage = await collectOpen({ sources: many, window, profiles: {}, telegram, youtube, web: { ...web, feedPosts: async () => { knocks++; throw new Error("HTTP 503"); } }, secondTryMs: 0 });
  assert.equal(outage.report.filter((r) => !r.ok).length, 9);
  assert.equal(knocks, 13, "девять первых попыток и четыре повторных — дальше площадку не беспокоим");
  assert.equal(seen.find(([h]) => h === "alpha.example/en")[1].startsWith("https://cdn.example/"), true);
  assert.equal(seen.find(([h]) => h === "beta.example")[1], "https://beta.example/icon.png");
  assert.deepEqual(report.filter((r) => !r.ok).map((r) => r.key), ["web:alpha.example/hy"]);
  assert.equal(report.find((r) => r.key === "web:beta.example").since, 5);
});

test("память: вытесненное из ленты возвращается, удалённое издателем — нет", () => {
  const at = (h) => new Date(NOW - h * HOUR).toISOString();
  const make = (slug, h) => article("beta", "beta.example", slug, `Story number ${slug} about the city`, at(h));
  const [fresh, pushed, removed, ancient] = [make("new", 1), make("pushed", 20), make("removed", 2), make("ancient", 60)];
  const stranger = article("nobody", "nobody.example", "x", "Unknown publisher story text", at(3));
  const run = (report) => recall({ fresh: [fresh], report, remembered: { posts: [fresh, pushed, removed, ancient, stranger, post("gamma_ru", "Telegram память не нужна", { at: at(3) })], seen: { "web:beta.example": NOW - 2 * HOUR, "web:old.example": NOW - 9 * HOUR, "telegram:gamma_ru": NOW - HOUR } }, publisherOf: sources.publisherOf, now: NOW });
  const ids = (list) => list.map((p) => p.url.split("/").pop());
  const normal = run([{ key: "web:beta.example", ok: true, since: NOW - 10 * HOUR }]);
  assert.deepEqual(ids(normal.posts), ["new", "pushed"]);
  assert.equal(normal.returned, 1);
  assert.deepEqual(ids(run([{ key: "web:beta.example", ok: false }]).posts), ["new", "pushed", "removed"], "источник не ответил — верим памяти");
  const quiet = run(["web:beta.example", "web:old.example", "telegram:gamma_ru"].map((key) => ({ key, ok: false })));
  assert.deepEqual([...quiet.covered], ["web:beta.example"], "молчит недавно — помним; давно или Telegram — пробел в ленте");
  assert.equal(normal.memory.seen["web:beta.example"], NOW);
  const dir = mkdtempSync(join(tmpdir(), "rz-recent-"));
  try { assert.deepEqual(loadRecent(dir), { posts: [], seen: {}, runs: [], top: null }); saveRecent(dir, normal.memory, NOW); assert.deepEqual(ids(loadRecent(dir).posts), ["new", "pushed"]); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("перевод одной статьи узнаём по номеру, даже если общих слов нет", () => {
  const en = article("alpha", "alpha.example/en", "news/1082690", "Local federation picks a new chief\nThe vote took place on Monday in the capital.", "2026-12-21T09:00:00Z");
  const hy = article("alpha", "alpha.example/hy", "news/1082690", "Երկար սպասված որոշումն ընդունվել է\nՄանրամասները կհրապարակվեն ավելի ուշ, ասել են կազմակերպիչները։", "2026-12-21T09:05:00Z");
  const other = article("beta", "beta.example", "news/1082690", "Museum opens a photo exhibition downtown\nVisitors are welcome.", "2026-12-21T09:05:00Z");
  assert.equal(twinOf(en, sources.publisherOf(en)), "alpha:1082690");
  assert.equal(twinOf(other, sources.publisherOf(other)), null, "у издателя номера не общие");
  assert.equal(twinOf({ ...post("alpha_ru", "т"), link: "https://alpha.example/hy/news/1082690" }, sources.byAccount.get("telegram:alpha_ru")), "alpha:1082690");
  const posts = [...sampleDay(), en, hy, other].map((p) => ({ ...p, twin: p.platform === "web" ? twinOf(p, sources.publisherOf(p)) : null }));
  const { group } = groupStories(posts);
  assert.equal(group.get(en.id), group.get(hy.id));
  assert.notEqual(group.get(en.id), group.get(other.id));
});

test("одни и те же люди — ещё не одна новость: нужно и «что произошло»", () => {
  const filler = sampleDay();
  const pair = (a, b) => { const x = post("gamma_ru", a), y = post("delta_hy", b), z = post("gamma_ru", `${a} Подробности позже.`); const { group } = groupStories([...filler, x, z, y]); return group.get(x.id) === group.get(y.id); };
  assert.equal(pair("Роберт Сардарян попал в аварию и находится в больнице", "Ռոբերտ Սարդարյանը վթարի է ենթարկվել և հիվանդանոցում է"), true);
  assert.equal(pair("Депутат Роберт Сардарян: наш парламент снова ошибся", "Պատգամավոր Ռոբերտ Սարդարյան. խորհրդարանն ինձ չի լսում"), false);
});

test("английские имена: притяжательная форма та же, слово из заголовка — не имя", () => {
  assert.equal(soundKey("Kocharyan’s"), soundKey("Քոչարյանի"));
  const keys = [...features("Frenchman Named Armenian Football Chief Djorkaeff’s Brother", "en", new Set(["named", "football", "chief", "brother"])).keys()].filter((k) => k[0] === "~");
  assert.ok(keys.includes(`~${soundKey("Djorkaeff")}`));
  assert.ok(!keys.includes(`~${soundKey("Football")}`) && !keys.includes(`~${soundKey("Chief")}`));
  assert.deepEqual(features("Анна Григорян выступила", "ru").people.length, 0, "короткое имя не считается отдельной приметой");
  assert.equal(features("Роберт Кочарян выступил", "ru").people.length, 1);
});

test("заголовок без точки, сокращения целы; дата и имя — как принято в языке", () => {
  const title = (s) => splitHeadline(s).title;
  assert.equal(title("Премьер прибыл с рабочим визитом в Петербург."), "Премьер прибыл с рабочим визитом в Петербург");
  assert.equal(title("Աշխատանքային այցով ժամանեցի Սանկտ Պետերբուրգ։\nՆիկոլ"), "Աշխատանքային այցով ժամանեցի Սանկտ Պետերբուրգ");
  for (const same of ["Стоимость проекта выросла до 5 млн.", "Музей откроют в конце 2026 г.", "Продолжение следует, читайте завтра…"]) assert.equal(title(same), same);
  assert.equal(oneLine("Музей снова открыт для всех посетителей.", 80), "Музей снова открыт для всех посетителей");
  assert.deepEqual([titleDay("2026-12-21", "hy"), titleDay("2026-12-21", "ru")], ["Դեկտեմբերի 21", "21 декабря"]);
  assert.deepEqual(["Խաչատրյան", "Хачатрян", "Զվարթնոց", "Երևան"].map(latin), ["Khachatryan", "Khachatryan", "Zvartnots", "Yerevan"]);
});

test("читатель другого языка: своё название издания, перевод и «Читать на сайте»", () => {
  const ui = (lang) => ({ lang, tz: site.timeZone, reference: "2026-12-21", t: (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), cardTexts(lang)[key]), pageHref: () => "", shareUrl: () => "https://reverb.example/", cardImage: () => "" });
  useSprite("icons.svg");
  const news = [
    article("alpha", "alpha.example/en", "news/7001", "Melkonyan bridge reopens in Gyumri after repairs\nMayor Vardanyan said the work cost 740 million drams.", "2026-12-21T08:00:00Z"),
    ...sampleDay().filter((p) => p.lang !== "en").map((p) => ({ ...p, author: { ...p.author, handle: { alpha_hy: "delta_hy", beta_hy: "delta_hy" }[p.author.handle] || "gamma_ru" } })),
  ];
  const edition = buildEdition({ posts: news, views: new Map(), publisherOf: sources.publisherOf, site, rules, date: "2026-12-21", window, now: NOW });
  const day = unpackDay(JSON.parse(JSON.stringify(packDay(resolveDay(edition, { tweets: new Set(), authors: new Set() }, { publishers: sources.publishers })))));
  const story = day.stories.find((s) => s.leads.en && day.posts[s.leads.en].platform === "web");
  assert.ok(story, "английская статья вошла в общий сюжет");
  const lead = leadOf(day, story, "en");
  assert.deepEqual([nameOf(lead.author, "en"), nameOf(lead.author, "ru"), nameOf(lead.author, "hy")], ["Alpha", "Альфа", "Ալֆա"]);
  const own = toString(storyCard(ui("en"), day, story, { rank: 1, lead }));
  assert.match(own, /Read on the site/);
  assert.match(own, /<div class="signals"><\/div>/, "у статьи нет показателей — строка пуста и скрыта");
  assert.doesNotMatch(own, /data-translate/);
  assert.match(toString(translateLink(ui("ru"), lead)), /sl=en&amp;tl=ru/);
  assert.equal(translateLink(ui("ru"), { lang: "und" }), "");
  assert.equal(selectStories(day, { ...EMPTY, platforms: ["web"] }, "ru")[0].lead.platform, "web");
});

test("журнал обновлений: видно, какая площадка отказывала и как часто", () => {
  const report = (failed) => [...Array.from({ length: 10 }, (_, i) => ({ key: `telegram:c${i}`, ok: i > 0 })), ...Array.from({ length: 10 }, (_, i) => ({ key: `youtube:c${i}`, ok: i >= failed }))];
  let runs = [];
  for (let i = 48; i >= 0; i--) runs = noteRun(runs, report(i === 3 || i === 30 ? 4 : 1), NOW - i * HOUR);
  assert.equal(runs.length, 49);
  assert.equal(noteRun(runs, report(0), NOW + 2 * HOUR).length, 48, "старше двух суток не храним");
  assert.deepEqual(refusals(runs, NOW), { runs: 24, refused: { youtube: 1 } }, "один молчащий канал из десяти — не отказ площадки");
});

test("начало ленты: новым считаем только то, что вошло недавно, даже если сюжет оброс постами", () => {
  const at = (hours) => NOW + hours * HOUR;
  const first = noteTop(null, [{ id: "a", members: ["p1", "p2"] }], at(0));
  assert.equal(first.fresh.size, 0, "в первый запуск сравнивать не с чем");
  const soon = noteTop(first.top, [{ id: "a", members: ["p1"] }, { id: "b", members: ["p5"] }], at(0.5));
  assert.equal(soon.fresh.size, 0, "наблюдаем меньше часа");
  const later = noteTop(soon.top, [{ id: "a2", members: ["p9", "p2"] }, { id: "b", members: ["p5", "p6"] }, { id: "c", members: ["p7"] }], at(1));
  assert.deepEqual([...later.fresh], ["b", "c"], "сюжет a узнан по общему посту");
  const next = noteTop(later.top, [{ id: "b", members: ["p6"] }, { id: "c", members: ["p7", "p8"] }], at(1.5));
  assert.deepEqual([...next.fresh], ["c"], "b здесь уже час");
  assert.deepEqual([...noteTop(next.top, [{ id: "d", members: ["p1"] }], at(60)).fresh], ["d"], "через двое суток забываем");
});
