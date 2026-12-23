// Бот и часы в Cloudflare: кто может прислать сообщение, куда уходят решения, когда запускается робот.
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { DAILY_TITLE, forget, plan } from "../cloudflare/app.mjs";
import { applyDecisions, parseDecisions } from "../src/decisions.mjs";

const env = { TELEGRAM_BOT_TOKEN: "1:TOKEN", TELEGRAM_CHAT_ID: "1", WEBHOOK_SECRET: "s".repeat(64), GITHUB_TOKEN: "github_pat_test" };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; forget(); });

/** Подменяет сеть. routes: [кусок адреса, ответ или функция]. Возвращает список запросов. */
function network(routes = []) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ url: String(url), body, headers: options.headers || {} });
    const found = routes.find(([part]) => String(url).includes(part));
    const answer = typeof found?.[1] === "function" ? found[1](body, String(url)) : found?.[1];
    if (answer instanceof Error) throw answer;
    const { status = 200, json = { ok: true, result: { message_id: 5 } }, headers = {} } = answer || {};
    return new Response(status === 204 ? null : JSON.stringify(json), { status, headers });
  };
  return calls;
}
const snapshot = { json: { at: new Date().toISOString(), heat: null, top: {}, opinions: {}, state: { ok: 1, total: 1, failed: [] }, polls: { last: "2026-01-01", next: [{ id: "tg_a_1", question: "Первый?" }, { id: "tg_b_2", question: "Второй?" }], voted: [{ post: "tg_a_9", id: 33, url: "https://t.me/reverb_am/33" }] } } };
const files = [["contents/data/hidden.json", { json: { tweets: ["tg_old_1"], authors: [], polls: [] } }], ["contents/data/blocked.json", { status: 404, json: {} }], ["data/bot.json", snapshot]];
const post = (update, secret = env.WEBHOOK_SECRET, path = "/telegram") => worker.fetch(new Request(`https://bot.example${path}`, { method: "POST", headers: { "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify(update) }), env);
const message = (id, text) => ({ update_id: 1, message: { message_id: 1, from: { id, is_bot: false, first_name: "Имя", language_code: "ru" }, chat: { id, type: "private" }, text } });
const press = (id, data) => ({ update_id: 1, callback_query: { id: "q", from: { id }, data, message: { message_id: 7, chat: { id: 1 }, from: { is_bot: true }, text: "Карточка", entities: [] } } });
const sent = (calls, method) => calls.filter((c) => c.url.endsWith(`/${method}`)).map((c) => c.body);
const runs = (calls) => calls.filter((c) => c.url.includes("/dispatches"));

test("чужие запросы не проходят", async () => {
  const calls = network(files);
  assert.equal((await post(message(1, "/status"), "x".repeat(64))).status, 403);
  assert.equal((await post(message(1, "/status"), "")).status, 403);
  assert.equal((await post(message(1, "/status"), env.WEBHOOK_SECRET, "/")).status, 404);
  assert.equal((await worker.fetch(new Request("https://bot.example/telegram"), env)).status, 404);
  assert.equal((await worker.fetch(new Request("https://bot.example/telegram", { method: "POST", body: "{}" }), { ...env, WEBHOOK_SECRET: undefined })).status, 403, "без настроенного секрета закрыто для всех");
  assert.equal(calls.length, 0);
});

test("читатель: ответ сразу, обращение уходит редактору, в GitHub ничего не попадает", async () => {
  const calls = network(files);
  assert.equal((await post(message(50, "/start"))).status, 200);
  assert.ok(!/получаса/.test(sent(calls, "sendMessage")[0].text), "о задержке больше не предупреждаем");
  await post(message(50, "Личное сообщение"));
  assert.ok(sent(calls, "sendMessage").some((m) => m.chat_id === "1" && /Личное сообщение/.test(m.text)));
  const github = calls.filter((c) => c.url.includes("github"));
  assert.ok(!JSON.stringify(github).includes("Личное") && !JSON.stringify(github).includes("50"), "роботу о читателях не сообщаем");
  assert.equal(runs(calls).length, 0);
});

test("решение редактора: уходит роботу проверенным списком и сразу учитывается ботом", async () => {
  const calls = network([["/dispatches", { status: 204 }], ...files]);
  await post(press(1, "h:tg_a_9"));
  const [run] = runs(calls);
  assert.match(run.url, /workflows\/bot\.yml/);
  assert.equal(run.body.ref, "main");
  assert.deepEqual(parseDecisions(run.body.inputs.decisions), [{ list: "tweets", value: "tg_a_9", on: true }, { list: "polls", value: "https://t.me/reverb_am/33", on: true }]);
  assert.equal(sent(calls, "deleteMessage")[0].message_id, 33, "опрос по скрытому посту убран из канала");
  await post(message(1, "/hidden"));
  assert.match(JSON.stringify(sent(calls, "sendMessage").at(-1)), /tg_a_9/, "робот ещё записывает, а бот уже помнит");
  await post(press(66, "h:tg_b_2"));
  assert.equal(runs(calls).length, 1, "чужое нажатие ничего не меняет");
});

test("опрос: заменить и отменить", async () => {
  const calls = network([["/dispatches", { status: 204 }], ...files]);
  await post(message(1, "/poll"));
  assert.match(sent(calls, "sendMessage").at(-1).text, /Первый/);
  await post(press(1, "p:tg_a_1"));
  assert.match(sent(calls, "sendMessage").at(-1).text, /Второй/);
});

test("сбои: ключ GitHub не подошёл — редактор узнаёт; Telegram недоступен — сообщение придёт ещё раз", async () => {
  let calls = network([["/dispatches", { status: 401, json: {} }], ...files]);
  assert.equal((await post(press(1, "h:tg_a_1"))).status, 200);
  assert.match(sent(calls, "sendMessage").at(-1).text, /не сохранилось.*401/);
  forget();
  calls = network([["api.telegram.org", new Error("нет сети")], ...files]);
  assert.equal((await post(message(50, "привет"))).status, 503);
});

test("часы: расписание суток по Еревану", () => {
  const ticks = Array.from({ length: 48 }, (_, i) => Date.parse("2026-12-24T00:10:00+04:00") + i * 30 * 6e4);
  const times = (kind) => ticks.filter((ms) => plan(ms) === kind).map((ms) => new Date(ms + 4 * 36e5).toISOString().slice(11, 16)).join(" ");
  assert.equal(times("daily"), "08:10");
  assert.equal(times("live"), "00:10 02:10 04:10 06:10 09:10 09:40 10:10 10:40 11:10 11:40 12:10 12:40 13:10 13:40 14:10 14:40 15:10 15:40 16:10 16:40 17:10 17:40 18:10 18:40 19:10 19:40 20:10 20:40 21:10 22:10 23:10");
  assert.match(readFileSync(new URL("../cloudflare/wrangler.jsonc", import.meta.url), "utf8"), /"crons": \["10,40 \* \* \* \*"\]/, "Cloudflare будит программу ровно в эти минуты");
});

test("часы: запуск, проверка через полчаса и повтор — только если сайт не обновился", async () => {
  const tick = (time) => worker.scheduled({ scheduledTime: Date.parse(`2026-12-24T${time}:00+04:00`) }, env);
  let calls = network([["/dispatches", { status: 204, headers: { "github-authentication-token-expiration": "2099-01-01 00:00:00 UTC" } }]]);
  for (const time of ["08:10", "09:10", "09:40", "02:10"]) await tick(time);
  assert.deepEqual(runs(calls).map((c) => c.body.inputs), [{}, { live: "true" }, { live: "true" }, { live: "true" }]);
  assert.equal(calls.length, 4, "кроме запусков, ничего не спрашиваем и никому не пишем");
  calls = network();
  for (const time of ["01:10", "01:40", "03:10", "07:40"]) await tick(time);
  assert.equal(calls.length, 0, "в тихие часы не делаем ничего");
  const history = (list) => [["/dispatches", { status: 204 }], ["/runs?", { json: { workflow_runs: list } }]];
  calls = network(history([{ display_title: DAILY_TITLE, status: "completed", conclusion: "success" }]));
  await tick("08:40");
  assert.equal(runs(calls).length, 0);
  assert.match(decodeURIComponent(calls[0].url), /created=>=2026-12-24T04:08:00Z/);
  calls = network(history([{ display_title: "Лента", status: "completed", conclusion: "success" }, { display_title: DAILY_TITLE, status: "completed", conclusion: "failure" }]));
  await tick("08:40");
  assert.deepEqual(runs(calls)[0].body.inputs, {}, "обновилась только лента — итоги дня догоняем");
  calls = network(history([{ display_title: "Лента", status: "in_progress", conclusion: null }]));
  await tick("22:40");
  assert.equal(runs(calls).length, 0, "ещё идёт — не мешаем");
  calls = network(history([]));
  await tick("02:40");
  assert.deepEqual(runs(calls).map((c) => c.body.inputs), [{ live: "true" }], "ночной запуск потерялся — повторяем");
  calls = network([["/dispatches", { status: 204, headers: { "github-authentication-token-expiration": new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 19).replace("T", " ") + " UTC" } }]]);
  await tick("08:10");
  assert.match(sent(calls, "sendMessage")[0].text, /через 5 дн/);
});

test("решения: робот принимает только то, что может прислать бот", () => {
  assert.throws(() => parseDecisions('[{"list":"tweets","value":"../../etc","on":true}]'));
  assert.throws(() => parseDecisions('[{"list":"__proto__","value":"tg_a_1","on":true}]'));
  assert.throws(() => parseDecisions('[{"list":"polls","value":"https://evil.example/1","on":true}]'));
  assert.throws(() => parseDecisions('{"list":"tweets"}'));
  assert.deepEqual(parseDecisions("[]"), []);
  const store = { hidden: { tweets: ["tg_a_1"], authors: [], polls: [] }, blocked: new Set() };
  assert.deepEqual(applyDecisions(store, [{ list: "tweets", value: "tg_a_1", on: true }]), { changed: false, rebuild: false }, "повтор ничего не меняет");
  assert.deepEqual(applyDecisions(store, [{ list: "blocked", value: "a".repeat(20), on: true }]), { changed: true, rebuild: false });
  assert.deepEqual(applyDecisions(store, [{ list: "tweets", value: "tg_a_1", on: false }]), { changed: true, rebuild: true });
});
