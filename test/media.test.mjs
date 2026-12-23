// Картинки Telegram: мёртвый адрес заменяется свежим, удалённый пост исчезает, старый день берёт запасную картинку.
import { test } from "node:test";
import assert from "node:assert/strict";
import { livePictures, refreshMedia } from "../src/media.mjs";
import { post } from "./fixture.mjs";

const cdn = (name) => [{ type: "photo", url: `https://cdn4.telesco.pe/file/${name}.jpg` }];

test("картинки: живые не трогаем, мёртвые обновляем, удалённые посты помечаем", async () => {
  const [ok, dead, removed] = ["ok", "dead", "removed"].map((name, i) => post("alpha_ru", name, { id: 10 + i, media: cdn(name) }));
  const asked = [];
  const telegram = { find: async (channel, ids) => { asked.push([channel, ids]); return new Map([[11, { media: cdn("fresh") }], [12, null]]); } };
  const result = await refreshMedia({ posts: [ok, dead, removed], known: {}, telegram, now: 1000, alive: async (url) => url.includes("/ok") });
  assert.deepEqual(asked, [["alpha_ru", [11, 12]]]);
  assert.deepEqual([result.renewed, result.gone], [1, 1]);
  assert.equal(result.known[dead.id].urls[0], cdn("fresh")[0].url);
  assert.equal(result.known[removed.id].gone, true);
});

test("картинки: просроченный адрес Telegram не показываем, адрес сайта не портится", () => {
  const list = [...cdn("a"), { type: "photo", url: "https://news.example/a.jpg" }];
  assert.equal(livePictures(list, null, 0, 36e5).length, 2);
  assert.deepEqual(livePictures(list, null, 0, 40 * 36e5).map((m) => m.url), ["https://news.example/a.jpg"]);
  assert.equal(livePictures(cdn("a"), { at: 39 * 36e5, urls: ["https://cdn4.telesco.pe/file/b.jpg"] }, 0, 40 * 36e5)[0].url, "https://cdn4.telesco.pe/file/b.jpg");
});

test("картинки: проверенную недавно второй раз не спрашиваем", async () => {
  const one = post("alpha_ru", "ok", { id: 10, media: cdn("ok") });
  let asked = 0;
  const check = (known, now) => refreshMedia({ posts: [one], known, telegram: {}, now, alive: async () => { asked++; return true; } });
  const first = await check({}, 1000);
  const soon = await check(first.known, 1000 + 36e5);
  assert.deepEqual([asked, first.checked, soon.checked], [1, 1, 0]);
  assert.deepEqual(soon.known, first.known, "время последней проверки остаётся прежним");
  await check(soon.known, 1000 + 2 * 36e5);
  assert.equal(asked, 2);
});
