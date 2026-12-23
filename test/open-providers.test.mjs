import { test } from "node:test";
import assert from "node:assert/strict";
import { createTelegramWebClient, htmlToText, normalizeWebMessage, parseChannelPage, parseCount, trimSignature } from "../src/provider/telegram-web.mjs";
import { createYoutubeClient, parseYoutubeFeed, parseYoutubeProfile } from "../src/provider/youtube.mjs";
import { collectOpen, dropBoilerplate, hideDisabledReactions } from "../src/collect.mjs";
import { sources, post } from "./fixture.mjs";

const message = ({ id, at, text = "", views = "1.2K", extra = "", reactions = "" }) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message text_not_supported_wrap js-widget_message" data-post="alpha_ru/${id}">
<div class="tgme_widget_message_user"><a href="https://t.me/alpha_ru"><i class="tgme_widget_message_user_photo"><img src="https://cdn.example/a.jpg"></i></a></div>${extra}
${text ? `<div class="tgme_widget_message_text js-message_text" dir="auto">${text}</div>` : ""}${reactions}
<div class="tgme_widget_message_footer compact js-message_footer"><div class="tgme_widget_message_info short js-message_info"><span class="tgme_widget_message_views">${views}</span><span class="tgme_widget_message_meta"><a class="tgme_widget_message_date" href="https://t.me/alpha_ru/${id}"><time datetime="${at}" class="time">10:00</time></a></span></div></div></div></div>`;
const page = (messages, before) => `<meta property="og:title" content="Альфа &amp; Тест"><div class="tgme_channel_info_header"><i class="tgme_page_photo_image bgcolor1" data-content="A"><img src="https://cdn.example/avatar.jpg"></i><div class="tgme_channel_info_header_title"><span dir="auto">Альфа &amp; Тест</span></div><div class="tgme_channel_info_header_labels"><i class="verified-icon"> ✔</i></div></div>
<div class="tgme_channel_info_counter"><span class="counter_value">47.7K</span> <span class="counter_type">subscribers</span></div>${before ? `<a class="tme_messages_more js-messages_more" data-before="${before}"></a>` : ""}${messages.join("")}`;

test("Telegram: числа, сущности и переносы", () => {
  assert.deepEqual(["390", "2.66K", "1.05M", "", "x"].map(parseCount), [390, 2660, 1050000, null, null]);
  assert.equal(htmlToText("Раз<br/>два &#33; <b>три</b>&nbsp;&laquo;четыре&raquo;"), "Раз\nдва ! три «четыре»");
  assert.equal(trimSignature("Новость дня\n\n👉 Подписывайтесь на @alpha_ru", "alpha_ru"), "Новость дня");
  assert.equal(trimSignature("Спор вокруг @alpha_ru продолжается в суде и в прессе уже третью неделю подряд", "alpha_ru"), "Спор вокруг @alpha_ru продолжается в суде и в прессе уже третью неделю подряд");
});

test("Telegram: разбор страницы — реакции, платные звёзды, фото, видео, пересылка, служебные записи", () => {
  const reactions = `<div class="tgme_widget_message_reactions js-message_reactions"><span class="tgme_reaction"><i class="emoji" style="background-image:url('//telegram.org/x.png')"><b>👎</b></i>1.1K</span><span class="tgme_reaction"><i class="emoji"><b>❤</b></i>8</span><span class="tgme_reaction tgme_reaction_paid"><i class="icon"></i>500</span></div>`;
  const photo = `<a class="tgme_widget_message_photo_wrap 1 2" href="#" style="width:800px;background-image:url('https://cdn.example/photo.jpg')"><div class="tgme_widget_message_photo" style="padding-top:50%"></div></a>`;
  const video = `<a class="tgme_widget_message_video_player grouped_media_wrap" data-ratio="0.8" href="#"><i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn.example/video.jpg')"></i></a>`;
  const forwarded = `<div class="tgme_widget_message_forwarded_from accent_color">Forwarded from&nbsp;<a class="tgme_widget_message_forwarded_from_name" href="https://t.me/other/5"><span dir="auto">Другой</span></a></div>`;
  const parsed = parseChannelPage(page([
    message({ id: 10, at: "2026-12-21T06:00:00+00:00", text: "Первый <a href=\"https://alpha.example/1\">пост</a>", reactions, extra: photo + video }),
    message({ id: 11, at: "2026-12-21T07:00:00+00:00", text: "Чужой", extra: forwarded }),
    message({ id: 12, at: "2026-12-21T07:30:00+00:00", text: "" }).replace("text_not_supported_wrap", "service_message"),
  ], 10), "alpha_ru");
  assert.deepEqual({ ...parsed.channel, description: undefined }, { title: "Альфа & Тест", avatar: "https://cdn.example/avatar.jpg", verified: true, followers: 47700, description: undefined });
  assert.equal(parsed.messages.length, 2);
  const [first, second] = parsed.messages;
  assert.deepEqual(first.reactions, [["👎", 1100], ["❤", 8]]);
  assert.deepEqual(first.media.map((m) => [m.type, m.url, m.width, m.height]), [["photo", "https://cdn.example/photo.jpg", 800, 400], ["video", "https://cdn.example/video.jpg", 800, 1000]]);
  assert.deepEqual(first.links, ["https://alpha.example/1"]);
  assert.equal(second.forwarded.url, "https://t.me/other/5");
  const p = normalizeWebMessage(first, { username: "alpha_ru", name: "Альфа" }, parsed.channel);
  assert.deepEqual(p.metrics, { likes: 1108, reposts: null, quotes: null, replies: null, views: 1200 });
  assert.equal(normalizeWebMessage(second, { username: "alpha_ru" }, parsed.channel).isRetweet, true);
});

test("Telegram: листает назад до начала дня и берёт только нужное окно", async () => {
  const asked = [];
  const pages = { "": page([message({ id: 30, at: "2026-12-21T19:00:00Z", text: "Вечер" }), message({ id: 31, at: "2026-12-22T01:00:00Z", text: "Завтра" })], 30), 30: page([message({ id: 20, at: "2026-12-20T10:00:00Z", text: "Вчера" }), message({ id: 21, at: "2026-12-21T05:00:00Z", text: "Утро" })], 20) };
  const client = createTelegramWebClient({ pauseMs: 0, fetchImpl: async (url) => { const before = new URL(url).searchParams.get("before") || ""; asked.push(before); return new Response(pages[before]); } });
  const { posts, views, complete } = await client.channelPosts({ username: "alpha_ru", name: "Альфа" }, { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") });
  assert.deepEqual(posts.map((p) => p.text).sort(), ["Вечер", "Утро"]);
  assert.deepEqual(asked, ["", "30"]);
  assert.equal(views.length, 4);
  assert.equal(complete, true);
  let tries = 0;
  const closed = createTelegramWebClient({ retryPauseMs: 1, fetchImpl: async () => { tries++; return new Response("", { status: 302, headers: { location: "https://t.me/alpha_ru" } }); } });
  await assert.rejects(() => closed.channelPosts({ username: "alpha_ru" }, { start: 0, end: 1 }), /302/);
  assert.equal(tries, 3, "временное перенаправление проверяем повторно");
  await assert.rejects(() => client.channelPosts({ username: "../evil" }, { start: 0, end: 1 }), /неверное имя/);
});

const entry = (id, at, views = 100, likes = 5, kind = "watch?v=") => `<entry><yt:videoId>${id}</yt:videoId><title>Видео &quot;${id}&quot;</title><link rel="alternate" href="https://www.youtube.com/${kind}${id}"/><published>${at}</published><media:description>Описание</media:description><media:community><media:starRating count="${likes}" average="5.00"/><media:statistics views="${views}"/></media:community></entry>`;
test("YouTube: лента, короткие видео и честная неполнота", async () => {
  const xml = `<feed><title>Канал</title>${entry("aaaaaaaaaaa", "2026-12-21T06:00:00+00:00", 700, 9, "shorts/")}${entry("bbbbbbbbbbb", "2026-12-19T06:00:00+00:00")}</feed>`;
  const [short, old] = parseYoutubeFeed(xml);
  assert.deepEqual([short.title, short.views, short.likes, short.short, old.short], ["Видео \"aaaaaaaaaaa\"", 700, 9, true, false]);
  const window = { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") };
  const read = (body) => createYoutubeClient({ fetchImpl: async () => new Response(body) }).channelPosts({ id: "UCaaaaaaaaaaaaaaaaaaaaaa", name: "Канал" }, window);
  const some = await read(xml);
  assert.deepEqual(some.posts.map((p) => [p.url, p.metrics.views]), [["https://www.youtube.com/shorts/aaaaaaaaaaa", 700]]);
  assert.equal(some.complete, true);
  const busy = Array.from({ length: 15 }, (_, i) => entry(`v${String(i).padStart(10, "0")}`, "2026-12-21T12:00:00Z")).join("");
  assert.equal((await read(`<feed><title>К</title>${busy}</feed>`)).complete, false);
});

test("YouTube: подписчики — только своего канала, а не соседнего", () => {
  const text = "\\u200e\\u2068@other\\u2069 • \\u20687.3K subscribers\\u2069 … \\u200e\\u2068@Mine\\u2069 • \\u2068795K subscribers\\u2069";
  const profile = parseYoutubeProfile(`"vanityChannelUrl":"http://www.youtube.com/@Mine" ${text} <meta property="og:image" content="https://yt.example/a=s900-c">`);
  assert.deepEqual(profile, { handle: "Mine", avatar: "https://yt.example/a=s176-c", followers: 795000 });
  assert.equal(parseYoutubeProfile("\"accessibilityLabel\":\"889 thousand subscribers, 8 videos\"").followers, 889000);
  assert.equal(parseYoutubeProfile("пусто").followers, null);
});

test("выключенные реакции — неизвестность, а повторяющаяся подпись — не новость", () => {
  const quiet = Array.from({ length: 6 }, (_, i) => post("alpha_ru", `Новость ${i}\nЧитайте нас в приложении`, { reactions: [] }));
  assert.ok(hideDisabledReactions(quiet).every((p) => p.metrics.likes === null));
  assert.ok(hideDisabledReactions([...quiet, post("alpha_ru", "x", {})]).every((p) => p.metrics.likes !== null));
  assert.deepEqual([...new Set(dropBoilerplate(quiet).map((p) => p.text.split("\n").length))], [1]);
});

test("сбой одного канала не ломает сбор и попадает в отчёт", async () => {
  const window = { start: 0, end: 1 };
  const telegram = { stats: {}, channelPosts: async ({ username }) => { if (username === "beta_hy") throw new Error("HTTP 302"); return { posts: [post(username, "Текст")], info: { title: username, description: "" }, views: [1], complete: true }; } };
  const youtube = { stats: {}, profile: async () => ({ handle: "A", followers: 1 }), channelPosts: async () => ({ posts: [], info: {}, views: [], complete: true }) };
  const profiles = {};
  const { posts, report } = await collectOpen({ sources, window, profiles, telegram, youtube, secondTryMs: 0 });
  assert.equal(posts.length, sources.telegramChannels.length - 1);
  assert.deepEqual(report.filter((r) => !r.ok).map((r) => [r.key, r.error]), [["telegram:beta_hy", "HTTP 302"]]);
  assert.ok(profiles["telegram:alpha_ru"] && profiles["youtube:ucaaaaaaaaaaaaaaaaaaaaaa"].handle === "A");
});
