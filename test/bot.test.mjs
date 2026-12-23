// Бот: обращения читателей, пульт редактора, ссылки между сайтом и ботом, скрытое.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUTTONS, COMMANDS, T } from "../src/bot-text.mjs";
import { createBot, personCode } from "../src/bot.mjs";
import { hiddenPolls, readHidden, saveHidden, wipeHidden } from "../src/hidden.mjs";
import { parseStart, refOf, startParam } from "../src/links.mjs";
import { TelegramError, telegram } from "../src/lib/telegram.mjs";
import { site as siteConfig, sources as base } from "./fixture.mjs";

const OWNER = 1;
const site = { ...siteConfig, repo: "", social: { telegramBot: "test_bot", telegramChannel: "test_channel" } };
const sources = { ...base, webFeeds: [{ org: "alpha", url: "https://alpha.example/rss", handle: "alpha.example" }] };
const POST = "tg_alpha_ru_15";

/** Разметка сообщения так, как её вернёт Telegram: спрятанные ссылки — в entities. */
const entitiesOf = (html) => [...html.matchAll(/<a href="([^"]+)">/g)].map((m) => ({ type: "text_link", offset: 0, length: 1, url: m[1].replace(/&amp;/g, "&") }));
function setup(extra = {}) {
  const calls = [];
  const store = { hidden: { tweets: [], authors: [], polls: [] }, blocked: new Set(), log: [] };
  const api = async (method, payload) => { calls.push({ method, ...payload }); if (extra.fail?.(method, payload)) throw new TelegramError(method, 403, "Forbidden"); return { message_id: calls.length }; };
  const bot = createBot({ site, siteUrl: "https://reverb.example", sources, owner: String(OWNER), token: "1:token", api, store, today: () => "2026-12-23",
    snapshot: async () => ({ at: new Date().toISOString(), heat: { level: 7, stage: 3 }, top: { hy: [], ru: [{ title: "Мост <открыт>", url: "https://reverb.example/ru/p/1/", sources: "3 источника" }], en: [] }, opinions: { ru: [{ who: "Гагик Варданян", quote: "«Парк нужен»", url: "https://reverb.example/x" }] }, state: { ok: 5, total: 6, failed: ["telegram:beta_hy"] } }), ...extra });
  let n = 0;
  const from = (id, lang) => ({ id, is_bot: false, first_name: "Имя", username: "nick", language_code: lang });
  return {
    calls, store,
    say: (id, text, { lang = "ru", reply } = {}) => bot.handle({ update_id: ++n, message: { message_id: n, from: from(id, lang), chat: { id, type: "private" }, text, ...(reply ? { reply_to_message: reply } : {}) } }),
    press: (id, data, message) => bot.handle({ update_id: ++n, callback_query: { id: "q", from: from(id, "ru"), data, message } }),
    raw: (update) => bot.handle(update),
    /** Последнее сообщение бота этому человеку — в том виде, в каком на него отвечают. */
    last: (id) => { const c = calls.filter((x) => x.method === "sendMessage" && String(x.chat_id) === String(id)).at(-1); return c && { message_id: 9, chat: { id }, from: { is_bot: true }, text: c.text.replace(/<[^>]+>/g, ""), html: c.text, entities: entitiesOf(c.text), reply_markup: c.reply_markup }; },
    count: (id) => calls.filter((x) => x.method === "sendMessage" && String(x.chat_id) === String(id)).length,
  };
}
const dataOf = (msg) => (msg.reply_markup.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean);

test("ссылка со страницы поста: помещается в предел Telegram и читается обратно", () => {
  const param = startParam({ lang: "hy", topic: "r", id: "web_armenianweekly_4ef5d043abea", date: "2026-12-22" });
  assert.ok(param.length <= 64);
  assert.deepEqual(parseStart(param), { lang: "hy", topic: "r", id: "web_armenianweekly_4ef5d043abea", date: "2026-12-22" });
  assert.equal(parseStart(startParam({ lang: "ru", topic: "e", id: "yt_-a_b-c_d-ef", date: "2026-12-22" })).id, "yt_-a_b-c_d-ef");
  assert.equal(startParam({ lang: "ru", topic: "r", id: `fb_${"x".repeat(80)}`, date: "2026-12-22" }), "ru-r", "слишком длинный номер: открываем бота просто с темой");
  for (const bad of ["", "ru", "ru-z", "ru-r-261222-../../etc", "to-5-ru-r", "ru-r-261222-drop"]) assert.equal(parseStart(bad), null, bad);
});

test("какой пост имеет в виду человек", () => {
  assert.equal(refOf("уберите https://reverb.example/ru/p/2026-12-22/tg_alpha_ru_15/ пожалуйста", sources).id, POST);
  assert.equal(refOf("t.me/Alpha_RU/15", sources).id, POST, "имя канала — как в списке источников");
  assert.equal(refOf("https://t.me/s/alpha_ru/15?single", sources).org, "alpha");
  assert.deepEqual([refOf("канал https://t.me/alpha_ru", sources).id, refOf("канал https://t.me/alpha_ru", sources).org], ["", "alpha"]);
  assert.equal(refOf("https://youtu.be/abcdefghijk?t=5", sources).id, "yt_abcdefghijk");
  assert.equal(refOf("https://www.youtube.com/watch?list=1&v=abcdefghijk", sources).id, "yt_abcdefghijk");
  assert.match(refOf("https://alpha.example/news/1?utm_source=tg", sources).id, /^web_alpha_[0-9a-f]{12}$/);
  assert.equal(refOf("https://alpha.example/news/1?utm_source=tg", sources).id, refOf("https://alpha.example/news/1", sources).id);
  assert.equal(refOf("просто текст без ссылок. Совсем", sources), null);
});

test("тексты: три языка, все команды и кнопки понятны боту, пределы Telegram", () => {
  for (const lang of ["hy", "ru", "en"]) {
    assert.ok(T[lang].description.length <= 512 && T[lang].about.length <= 120);
    for (const command of Object.keys(T[lang].commands)) assert.ok(COMMANDS[command] || T[command], `${lang}: /${command}`);
    assert.deepEqual(Object.keys(BUTTONS[lang]), Object.keys(BUTTONS.ru));
  }
  const labels = Object.values(BUTTONS).flatMap((b) => Object.values(b));
  assert.equal(new Set(labels).size, labels.length, "по надписи узнаём язык, поэтому надписи не повторяются");
});

test("просьба убрать пост: одно нажатие на сайте → карточка редактору → скрыто → читателю сообщили", async () => {
  const b = setup();
  await b.say(50, `/start ${startParam({ lang: "hy", topic: "r", id: POST, date: "2026-12-22" })}`);
  const card = b.last(OWNER);
  assert.match(card.text, /Просьба убрать пост.*Имя @nick/s);
  assert.match(card.html, /https:\/\/reverb\.example\/ru\/p\/2026-12-22\/tg_alpha_ru_15\//);
  assert.deepEqual(dataOf(card), [`h:${POST}`, "a:alpha", "no", "block"]);
  assert.match(b.last(50).text, /Խնդրանքն ընդունված է/, "язык — тот, на котором читали сайт");
  await b.press(OWNER, `h:${POST}`, card);
  assert.deepEqual(b.store.hidden.tweets, [POST]);
  assert.deepEqual(b.store.log, [{ list: "tweets", value: POST, on: true }]);
  assert.match(b.last(50).text, /հեռացված է/);
  const edited = b.calls.find((c) => c.method === "editMessageText");
  assert.match(edited.text, /Пост скрыт.*Читателю сообщили/s);
  assert.equal(edited.entities, card.entities, "адресат остаётся в карточке");
  await b.press(OWNER, `u:${POST}`, card);
  assert.deepEqual(b.store.hidden.tweets, []);
});

test("кнопки и команды редактора у читателя не работают", async () => {
  const b = setup();
  await b.say(50, "привет");
  const card = b.last(OWNER);
  for (const data of [`h:${POST}`, "a:alpha", "pd:2026-12-23", "block", "ok"]) await b.press(66, data, card);
  await b.say(50, "/hidden");
  await b.say(50, "/status");
  assert.deepEqual(b.store, { hidden: { tweets: [], authors: [], polls: [] }, blocked: new Set(), log: [] });
  assert.match(b.last(50).text, /Это бот reverb/);
});

test("переписка: редактор отвечает на карточку, читатель — на ответ; чужую ссылку в тексте за адрес не принимаем", async () => {
  const b = setup();
  await b.say(50, `Прочтите <b>это</b> https://t.me/test_bot?start=to-999-ru-w`);
  const card = b.last(OWNER);
  assert.match(card.html, /&lt;b&gt;это/);
  assert.equal(card.entities[0].url.split("start=")[1], "to-50-ru-w", "адресат — всегда первая ссылка карточки");
  await b.say(OWNER, "Спасибо, разберёмся", { reply: card });
  assert.match(b.last(50).text, /Ответ редактора.*разберёмся/s);
  assert.equal(b.count(999), 0);
  assert.match(b.last(OWNER).text, /Ответ отправлен/);
  // Читатель не может притвориться карточкой: ссылка в его собственном сообщении не считается.
  await b.say(OWNER, "кому это?", { reply: { from: { is_bot: false }, text: "x", entities: [{ type: "text_link", url: "https://t.me/test_bot?start=to-999-ru-w" }] } });
  assert.equal(b.count(999), 0);
});

test("ошибка: бот спрашивает, ответ приходит редактору вместе с постом даже в следующем запуске", async () => {
  const first = setup();
  await first.say(50, `/start ${startParam({ lang: "ru", topic: "e", id: POST, date: "2026-12-22" })}`);
  assert.equal(first.count(OWNER), 0, "пока нечего передавать");
  const question = first.last(50);
  const second = setup();
  await second.say(50, "Имя написано неверно", { reply: question });
  assert.match(second.last(OWNER).text, /Ошибка.*Имя написано неверно/s);
  assert.ok(dataOf(second.last(OWNER)).includes(`h:${POST}`));
});

test("язык: кнопка, буквы сообщения, настройки Telegram, по умолчанию армянский", async () => {
  const b = setup();
  await b.say(50, BUTTONS.en.s, { lang: "ru" });
  assert.match(b.last(50).text, /Send the link to the channel/);
  await b.say(51, "Բարև, ալիք կա", { lang: "ru" });
  assert.match(b.last(51).text, /Փոխանցեցի/);
  await b.say(52, "/start", { lang: "de" });
  assert.match(b.last(52).text, /Բարև/);
  await b.say(53, "/ru", { lang: "de" });
  assert.match(b.last(53).text, /Здравствуйте/);
  await b.say(54, BUTTONS.ru.now);
  assert.match(b.last(54).html, /7 из 10, горячо[\s\S]*Мост &lt;открыт&gt;/);
  await b.say(55, "/now", { lang: "en" });
  assert.match(b.last(55).text, /no fresh data/, "нет данных на этом языке — честно говорим");
});

test("назойливость: предел сообщений, блокировка без хранения номера человека", async () => {
  const b = setup();
  for (let i = 0; i < 9; i++) await b.say(50, `сообщение ${i}`);
  assert.equal(b.count(OWNER), 5);
  assert.equal(b.count(50), 2, "одно подтверждение и одна просьба подождать");
  await b.press(OWNER, "block", b.last(OWNER));
  assert.deepEqual([...b.store.blocked], [personCode("1:token", 50)]);
  assert.deepEqual(b.store.log.map((d) => d.list), ["blocked"]);
  const before = b.calls.length;
  await b.say(50, "ещё");
  assert.equal(b.calls.length, before, "заблокированному не отвечаем");
  await b.say(77, undefined);
  assert.match(b.last(77).text, /только текст/);
  await b.raw({ update_id: 1, message: { from: { id: 5 }, chat: { id: -100, type: "group" }, text: "x" } });
  assert.equal(b.count(-100), 0);
});

test("редактор: ссылка на пост даёт кнопки, опрос меняется и отменяется, закрытый чат не ломает бота", async () => {
  const nextPoll = async (hidden) => (hidden.polls.includes("tg_alpha_ru_1") ? { question: "Второй?", post: { id: "tg_alpha_ru_2" } } : { question: "Первый?", post: { id: "tg_alpha_ru_1" } });
  const b = setup({ nextPoll, fail: (method, p) => method === "sendMessage" && p.chat_id === 50 });
  await b.say(OWNER, "https://t.me/alpha_ru/15");
  assert.deepEqual(dataOf(b.last(OWNER)), [`h:${POST}`, "a:alpha"]);
  await b.say(OWNER, "/status");
  assert.match(b.last(OWNER).text, /ответили 5 из 6[\s\S]*telegram:beta_hy/);
  await b.say(OWNER, "/poll");
  assert.match(b.last(OWNER).text, /Первый/);
  await b.press(OWNER, "p:tg_alpha_ru_1", b.last(OWNER));
  assert.match(b.last(OWNER).text, /Второй/);
  await b.press(OWNER, "pd:2026-12-23", b.last(OWNER));
  assert.match(b.last(OWNER).text, /опроса не будет/);
  assert.deepEqual(b.store.hidden.polls, ["tg_alpha_ru_1", "2026-12-23"]);
  assert.deepEqual(b.store.log.map((d) => d.list), ["polls", "polls"]);
  await b.say(OWNER, "ответ", { reply: { from: { is_bot: true }, entities: [{ type: "text_link", url: "https://t.me/test_bot?start=to-50-ru-r" }] } });
  assert.match(b.last(OWNER).text, /Не дошло/);
});

test("скрытое: файл читается человеком, тексты стираются из архива, итоги опроса убираются", () => {
  const dir = mkdtempSync(join(tmpdir(), "rz-hidden-"));
  try {
    writeFileSync(join(dir, "hidden.json"), '{ "tweets": [], "authors": [] }');
    saveHidden(dir, { ...readHidden(dir), tweets: ["a", "a", "b"] });
    assert.deepEqual(readHidden(dir), { tweets: ["a", "b"], authors: [], polls: [] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const day = { authors: { "telegram:x": { handle: "X", org: "xx" } }, posts: { a: { id: "a", author: "telegram:x", text: "Слова", media: [{}], opinion: { who: "Гагик Варданян", quote: "Парк нужен городу" } }, b: { id: "b", author: "telegram:x", text: "Другое" } } };
  const hidden = { tweets: new Set(["a"]), authors: new Set(), polls: new Set() };
  assert.deepEqual(hiddenPolls([{ url: "u1", quote: "Парк нужен городу!" }, { url: "u2", quote: "Иное" }], [day], hidden).map((p) => p.url), ["u1"]);
  assert.equal(wipeHidden(day, hidden), true);
  assert.deepEqual(day.posts.a, { id: "a", author: "telegram:x", text: "", media: [] });
  assert.equal(day.posts.b.text, "Другое");
  assert.equal(wipeHidden(day, hidden), false, "второй раз менять нечего");
});

test("Telegram: ждём, когда просят; токен в ошибку не попадает", async () => {
  const answers = [{ status: 429, body: { ok: false, error_code: 429, parameters: { retry_after: 2 } } }, { status: 200, body: { ok: true, result: 7 } }];
  const waits = [];
  const api = telegram("123:SECRET", { fetchImpl: async () => { const a = answers.shift(); return { status: a.status, json: async () => a.body }; }, pause: async (ms) => waits.push(ms) });
  assert.equal(await api("getMe"), 7);
  assert.deepEqual(waits, [3000]);
  const broken = telegram("123:SECRET", { fetchImpl: async (url) => { throw new Error(`fetch failed ${url}`); } });
  await assert.rejects(broken("getMe"), (error) => !String(error.stack).includes("SECRET") && error.code === 0);
});
