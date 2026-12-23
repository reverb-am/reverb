// «Резонанс» и накал: чьи слова, кто против, честная шкала.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveDay } from "../src/data.mjs";
import { buildEdition } from "../src/edition.mjs";
import { heatOf, pulseOf, stageOf } from "../src/heat.mjs";
import { mood } from "../src/mood.mjs";
import { dispute, opinionOf, resonance } from "../src/resonance.mjs";
import { cyrillic } from "../src/text.mjs";
import { post, rules, sampleDay, site, sources } from "./fixture.mjs";

const none = { tweets: new Set(), authors: new Set() };
const window = { start: Date.parse("2026-12-20T20:00:00Z"), end: Date.parse("2026-12-21T20:00:00Z") };
const day = (posts) => resolveDay(buildEdition({ posts, views: new Map(), publisherOf: sources.publisherOf, site, rules, date: "2026-12-21", window, now: Date.parse("2026-12-22T04:00:00Z") }), none);

test("мнение: имя рядом с фразой на трёх языках, должность и пересказ Facebook", () => {
  const hy = opinionOf(post("beta_hy", "«Գյուղական խանութների փակումը տնտեսական անարդարություն է». Հրայր Մելքոնյան\nՏնտեսագետ Հրայր Մելքոնյանի ֆեյսբուքյան գրառումը․ «Շատ խանութներ կփակվեն»"));
  assert.deepEqual(hy, { who: "Հրայր Մելքոնյան", role: "Տնտեսագետ", quote: "Գյուղական խանութների փակումը տնտեսական անարդարություն է", on: "facebook" });
  assert.equal(opinionOf(post("alpha_ru", "Арман Мелконян: главная угроза городу — это равнодушие чиновников")).who, "Арман Мелконян");
  assert.equal(opinionOf(post("alpha_ru", "Мы хотим жить в городе с чистым воздухом — Арман Мелконян")).quote, "Мы хотим жить в городе с чистым воздухом");
  assert.equal(opinionOf(post("gamma_en", "“The city must stop building towers in the centre”: Arman Melkonyan")).quote, "The city must stop building towers in the centre");
});

test("не мнение: эфир, рассказ о человеке, короткая фраза, призыв к насилию", () => {
  for (const text of ["Հարցազրույց քաղաքի ապագայի և նոր ծրագրերի շուրջ. Արամ Մելքոնյան", "ՈՒՂԻՂ. խորհրդարանի նիստը շարունակվում է այս պահին. Արամ Մելքոնյան", "Արամ Մելքոնյանի նոր գրքի շնորհանդեսի և ընթերցողների հետ հանդիպման մասին", "Երկրորդ սկիզբ. Լիկա Մելքոնյան", "Их надо убить, и тогда в городе станет спокойно — Арман Мелконян"]) assert.equal(opinionOf(post("alpha_ru", text)), null, text);
});

test("злость на событие — не несогласие со словами", () => {
  assert.deepEqual(mood([["😡", 29], ["🤬", 6], ["👍", 2], ["👎", 3], ["😁", 50]]), { yes: 2, no: 3 });
  assert.equal(dispute({ yes: 0, no: 0 }), 0);
  assert.ok(dispute({ yes: 0, no: 2 }) < dispute({ yes: 20, no: 40 }), "две оценки не делают мнение спорным");
});

test("резонанс: непопулярное впереди, один человек — одно мнение, безымянные каналы не участвуют", () => {
  const say = (handle, name, words, yes, no) => post(handle, `${words} — ${name}`, { views: 1500, reactions: [["👍", yes], ["👎", no]] });
  const list = resonance(day([...sampleDay(),
    say("alpha_ru", "Арман Мелконян", "Налог на пустые квартиры в столице давно пора поднять втрое", 4, 60),
    say("delta_ru", "Арман Мелконян", "Озеро нужно закрыть для туристов на целых два года подряд", 3, 20),
    say("delta_ru", "Лилит Сардарян", "Школьная форма помогает детям сосредоточиться на учёбе и дружбе", 60, 2),
    say("ghost_ru", "Гагик Варданян", "Все автобусы города пора покрасить в ярко-оранжевый цвет", 1, 90)]));
  const people = list.map((o) => o.post.opinion.who);
  assert.equal(people[0], "Арман Мелконян");
  assert.equal(list[0].kind, "against");
  assert.equal(people.filter((w) => w === "Арман Мелконян").length, 1);
  assert.ok(people.includes("Лилит Сардарян") && !people.includes("Гагик Варданян"));
});

test("накал: обычный день посередине, больше злости — выше, крайности редки, мало данных — нет шкалы", () => {
  const level = (irritation, activity, focus) => heatOf({ irritation, activity, focus, reactions: 9999 }).exact;
  assert.equal(Math.round(level(20, 14, 27) * 10) / 10, 5.5);
  assert.ok(level(30, 14, 27) > level(20, 14, 27) && level(20, 25, 27) > level(20, 14, 27) && level(20, 14, 60) > level(20, 14, 27));
  assert.ok(level(0, 0, 0) >= 1 && level(100, 100, 100) <= 10);
  assert.deepEqual([1, 2, 3, 6, 7, 10].map(stageOf), [0, 0, 1, 2, 3, 4]);
  assert.equal(pulseOf([post("alpha_ru", "т")], 5, 50), null);
  assert.equal(heatOf(null), null);
  const many = Array.from({ length: 10 }, () => post("alpha_ru", "т", { views: 10000, reactions: [["👍", 75], ["🤬", 25]] }));
  assert.deepEqual(pulseOf([...many, { ...many[0], metrics: { ...many[0].metrics, likes: null } }], 10, 40), { irritation: 25, activity: 10, focus: 25, reactions: 1000 });
});

test("имя говорящего по-русски", () => {
  assert.deepEqual(["Ռոբերտ Ղազարյան", "Հակոբ Սաղաթելյան", "Վահե Գասպարյան", "Մհեր Մելքոնյան"].map(cyrillic), ["Роберт Казарян", "Акоп Сагателян", "Ваге Гаспарян", "Мгер Мелконян"]);
});
