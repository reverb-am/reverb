// Посты в канал: когда выходят, что в них написано и как не опубликовать дважды.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTION, dueAt, eveningPost, isOut, signOf, visible } from "../src/channel-posts.mjs";

const hours = { morning: 8, evening: 21 };
const place = { siteUrl: "https://reverb.example/sub", lang: "ru", date: "2026-12-24" };
const lines = (n) => Array.from({ length: n }, (_, i) => ({ title: `Сюжет <${i}> & подробности`, source: "Альфа Тест", url: `https://reverb.example/sub/ru/p/2026-12-24/tg_a_${i}/` }));
const make = (extra = {}) => ({ before: { date: "2026-12-23", level: 6 }, poll: null, ru: { drivers: lines(3), quote: { who: "Арман Абовян", text: "Дороги нужно чинить зимой", url: "https://reverb.example/sub/ru/p/2026-12-24/tg_b_1/" } }, ...extra });
const post = (data) => eveningPost({ lang: "ru", heat: 7, data, sign: signOf("evening", place) });

test("посты в канал: утром до полудня, вечером с девяти, выключаются по отдельности", () => {
  const all = (settings) => Array.from({ length: 24 }, (_, h) => dueAt(h, settings)?.[0] || "-").join("");
  assert.equal(all(hours), "--------mmmm---------eee");
  assert.equal(all({ morning: null, evening: 21 }), "---------------------eee");
  assert.equal(all({ morning: 8, evening: null }), "--------mmmm------------");
  assert.equal(all(undefined), "-".repeat(24));
});

test("вечерний пост: накал, источник у каждой строки, чужая разметка не проходит", () => {
  const text = post(make());
  assert.match(text, /^<b>Накал дня: 7\/10, горячо<\/b>\n▰▰▰▰▰▰▰▱▱▱\n23 декабря было 6\n\n/);
  assert.equal((text.match(/ — Альфа Тест/g) || []).length, 3);
  assert.ok(text.includes("Сюжет &lt;0&gt; &amp; подробности") && !/<0>/.test(text));
  assert.match(text, /«Дороги нужно чинить зимой»<\/a>\nАрман Абовян\. За или против\?/);
  assert.ok(visible(text) <= CAPTION);
  assert.ok(!/undefined|null/.test(post(make({ before: null, ru: { drivers: [], quote: null } }))));
});

test("итог голосования показываем, только когда голосов достаточно", () => {
  const poll = { who: "Серж Мелконян", yes: 60, no: 30, votes: 19 };
  assert.ok(!/Голосование дня/.test(post(make({ poll }))));
  assert.match(post(make({ poll: { ...poll, votes: 20 } })), /Голосование дня<\/b>\nСерж Мелконян: согласны 60%, не согласны 30%/);
});

test("один пост в день: сегодняшний узнаём по ссылке, вчерашний не мешает", () => {
  const page = (text) => `<div class="tgme_widget_message_wrap"><div class="tgme_widget_message_text">${text.replaceAll('">', '" target="_blank" rel="noopener">')}</div></div>`;
  const html = page(post(make()));
  assert.ok(isOut(html, "evening", place));
  assert.ok(isOut(html, "evening", { ...place, siteUrl: "https://moved.example" }), "после переезда на другой домен пост тот же");
  assert.ok(!isOut(html, "evening", { ...place, date: "2026-12-25" }));
  assert.ok(!isOut(html, "morning", place));
  assert.equal(signOf("morning", { ...place, date: "2026-12-23" }), "https://reverb.example/sub/ru/d/2026-12-23/");
});
