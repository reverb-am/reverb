// Опрос дня: что выносим на голосование, как узнаём итоги, один раз в день.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { POLL, loadPolls, mergePolls, parsePolls, pickPoll, pollToday, questionOf, savePolls } from "../src/polls.mjs";
import { post } from "./fixture.mjs";

const said = (who, quote, kind = "against", id) => { const p = { ...post("alpha_ru", "т", { id }), lang: "ru", opinion: { who, quote } }; return { kind, post: p, posts: [p] }; };
const option = (text, percent) => `<div class="tgme_widget_message_poll_option"> <div class="tgme_widget_message_poll_option_percent">${percent}%</div> <div class="tgme_widget_message_poll_option_value"> <div class="tgme_widget_message_poll_option_text">${text}</div><div class="tgme_widget_message_poll_option_bar accent_bg" style="width:10%"></div></div></div>`;
const block = (id, at, question, options, votes) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="my_channel/${id}"><div class="tgme_widget_message_poll js-poll"> <div class="tgme_widget_message_poll_question">${question}</div> <div class="tgme_widget_message_poll_type">Anonymous Poll</div><a class="tgme_widget_message_poll_options" href="#">${options.map(([t, n]) => option(t, n)).join("")}</a></div><span class="tgme_widget_message_voters">${votes}</span><span class="copyonly"> voters</span><a class="tgme_widget_message_date" href="#"><time datetime="${at}" class="time">1</time></a></div></div>`;

test("на голосование: позиция, а не обвинение, вопрос или отчёт; без повторов", () => {
  const list = [said("Арман Мелконян", "Этот человек настоящий предатель и должен уйти"), said("Лилит Сардарян", "Мы планируем открыть три новые школы к осени"), said("Гагик Варданян", "Старый парк нужно оставить городу, а не застройщикам"), said("Нарек Асатрян", "Почему в городе до сих пор нет нормального музея?")];
  assert.equal(pickPoll(list, "ru").post.opinion.who, "Гагик Варданян");
  assert.equal(pickPoll(list, "ru", [{ who: "Гагик Варданян", quote: "Другое" }]).post.opinion.who, "Лилит Сардарян", "тот же человек — не чаще раза в неделю");
  assert.equal(pickPoll(list.slice(0, 1), "ru"), null);
  assert.equal(pickPoll([said("Гагик Варданян", "Парк нужен городу ".repeat(17))], "ru"), null, "длиннее 300 знаков Telegram не примет");
});

test("итоги: свои опросы узнаём, чужие не берём", () => {
  const own = questionOf({ who: "Սերժ Մելքոնյան", quote: "Քաղաքին պետք է նոր զբոսայգի" }, "hy");
  const yes = POLL.hy.options;
  const html = block(7, "2026-12-22T08:10:00+00:00", own, [[yes[0], 41], [yes[1], 52], [yes[2], 7]], "1.2K") + block(8, "2026-12-22T09:00:00+00:00", "Որքա՞ն է երկու անգամ երկու", [["3", 10], ["4", 90]], "55");
  const polls = parsePolls(html, "my_channel");
  assert.deepEqual(polls, [{ id: 7, lang: "hy", at: "2026-12-22T08:10:00.000Z", url: "https://t.me/my_channel/7", quote: "Քաղաքին պետք է նոր զբոսայգի", who: "Սերժ Մելքոնյան", yes: 41, no: 52, unsure: 7, votes: 1200 }]);
  const old = { ...polls[0], votes: 3 };
  const past = { ...polls[0], id: 2, url: "https://t.me/my_channel/2", at: "2026-12-10T08:10:00.000Z" };
  assert.deepEqual(mergePolls([old, past], polls).map((p) => p.votes), [1200, 1200]);
  assert.ok(pollToday(polls, "Asia/Yerevan", Date.parse("2026-12-22T18:00:00Z")));
  assert.equal(pollToday(polls, "Asia/Yerevan", Date.parse("2026-12-22T20:30:00Z")), null, "в Ереване уже следующий день");
  const dir = mkdtempSync(join(tmpdir(), "rz-polls-"));
  try { assert.deepEqual(loadPolls(dir), []); savePolls(dir, polls); assert.equal(loadPolls(dir)[0].votes, 1200); } finally { rmSync(dir, { recursive: true, force: true }); }
});
