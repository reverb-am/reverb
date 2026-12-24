import { pagesUrl, siteAddress } from "../src/address.mjs";
import { loadConfig } from "../src/config.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayWindow, formatShortDay, isYmd, parseTwitterDate, todayIn, ymdIn } from "../src/lib/dates.mjs";
import { formatCompact, plural } from "../src/lib/numbers.mjs";
import { fetchText, pool } from "../src/lib/pool.mjs";
import { esc, html, raw, toString } from "../src/lib/html.mjs";
import { TEXT_SIZES, normalizeTextSize } from "../src/reading.mjs";
import { oneLine, splitHeadline, tidy } from "../src/text.mjs";

test("день по Еревану: границы, смена года, несуществующие даты", () => {
  const w = dayWindow("2026-09-26", "+04:00");
  assert.equal(new Date(w.start).toISOString(), "2026-09-25T20:00:00.000Z");
  assert.equal(w.end - w.start, 864e5);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(todayIn("Asia/Yerevan", new Date("2026-12-31T20:00:00Z")), "2027-01-01");
  assert.equal(ymdIn("Asia/Yerevan", "2026-12-31T19:59:59Z"), "2026-12-31");
  assert.ok(isYmd("2028-02-29") && !isYmd("2026-02-30") && !isYmd("2026-2-3"));
  assert.equal(parseTwitterDate("Tue Dec 10 07:00:30 +0000 2024"), "2024-12-10T07:00:30.000Z");
  for (const lang of ["hy", "ru", "en"]) assert.match(formatShortDay("2026-12-21", lang), /21/);
});

test("числа и формы множественного числа", () => {
  const f = { one: "пост", few: "поста", many: "постов" };
  assert.deepEqual([1, 3, 25, 111, 121].map((n) => plural("ru", n, f)), ["пост", "поста", "постов", "постов", "пост"]);
  assert.match(formatCompact(12800, "en"), /12\.8K/i);
});

test("шаблоны экранируют всё, кроме явно помеченного", () => {
  assert.equal(toString(html`<b title="${'"><script>'}">${"<i>"}${raw("<u>")}</b>`), "<b title=\"&quot;&gt;&lt;script&gt;\">&lt;i&gt;<u></b>");
  assert.equal(esc("'&"), "&#39;&amp;");
});

test("размер текста: только десять известных значений", () => {
  assert.equal(TEXT_SIZES.length, 10);
  for (const size of TEXT_SIZES) assert.equal(normalizeTextSize(String(size)), size);
  for (const bad of [null, "", "110%", "1e2", 70, 190, "180;display:none"]) assert.equal(normalizeTextSize(bad), 100);
  assert.equal(normalizeTextSize("180"), 170);
});

test("заголовок и текст: украшения и служебные хвосты уходят, слова автора остаются", () => {
  assert.deepEqual(splitHeadline("🟨❗️ Мост открыли после ремонта\n▪️Работы шли год."), { title: "Мост открыли после ремонта", body: "Работы шли год." });
  assert.equal(splitHeadline("1⃣2⃣ 27 голосов из 33 отданы за нового президента").title, "27 голосов из 33 отданы за нового президента");
  assert.deepEqual(tidy("Մոստը բացվել է Գյումրիում այսօր առավոտյան ժամը տասին. Ավելին՝ https://alpha.example/news/1"), { text: "Մոստը բացվել է Գյումրիում այսօր առավոտյան ժամը տասին.", link: "https://alpha.example/news/1" });
  assert.equal(tidy("Коротко").text, "Коротко");
  assert.ok(oneLine("слово ".repeat(60), 50).length <= 51);
  assert.match(oneLine("слово ".repeat(60), 50), /слово…$/);
});

test("сеть: повтор при перегрузке, без повтора при 404, не больше N запросов сразу", async () => {
  let calls = 0;
  const flaky = async () => { calls++; return calls < 3 ? new Response("", { status: 503 }) : new Response("ok"); };
  assert.equal(await fetchText("https://x.example", { fetchImpl: flaky, pauseMs: 1 }), "ok");
  assert.equal(calls, 3);
  let missing = 0;
  await assert.rejects(() => fetchText("https://x.example", { fetchImpl: async () => { missing++; return new Response("", { status: 404 }); }, pauseMs: 1 }), /404/);
  assert.equal(missing, 1);
  let active = 0;
  let peak = 0;
  const out = await pool([1, 2, 3, 4, 5, 6], 2, async (n) => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 3)); active--; return n * 2; });
  assert.deepEqual(out, [2, 4, 6, 8, 10, 12]);
  assert.equal(peak, 2);
});

test("адрес сайта следует за именем репозитория, свой домен важнее", () => {
  assert.equal(pagesUrl("Some-Name/reverb"), "https://some-name.github.io/reverb");
  assert.equal(pagesUrl("some-name/some-name.github.io"), "https://some-name.github.io");
  assert.equal(pagesUrl(""), "");
  assert.equal(siteAddress({ domain: "", repo: "some-name/reverb" }), "https://some-name.github.io/reverb");
  assert.equal(siteAddress({ domain: "my.example", repo: "some-name/reverb" }), "https://my.example");
  const renamed = loadConfig({ GITHUB_REPOSITORY: "new-name/reverb", SITE_URL: "" });
  const expected = siteAddress({ domain: renamed.site.domain, repo: "new-name/reverb" });
  assert.deepEqual([renamed.siteUrl, renamed.site.repo, renamed.address], [expected, "new-name/reverb", expected.replace("https://", "")]);
  assert.equal(loadConfig({ GITHUB_REPOSITORY: "new-name/reverb", SITE_URL: "http://localhost:4173" }).address, renamed.address);
  // Протокол или косая черта в домене сломали бы все ссылки сайта разом.
  assert.match(renamed.site.domain, /^$|^(?:[a-z0-9-]+\.)+[a-z]{2,}$/);
  assert.equal(loadConfig({ GITHUB_REPOSITORY: "new-name/reverb", SITE_URL: "https://my.example/" }).siteUrl, "https://my.example");
});
