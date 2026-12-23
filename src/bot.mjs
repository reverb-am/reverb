// Бот reverb: обращения читателей и пульт редактора. Ничего о людях не хранит: репозиторий открыт.
// Кому отвечать и о каком посте речь, бот узнаёт из ссылки, спрятанной в его же сообщении (см. src/links.mjs).
// Здесь только решения; чтение очереди, запись файлов и запуск — в scripts/bot.mjs.
import { createHmac } from "node:crypto";
import { BUTTONS, COMMANDS, EDITOR, T } from "./bot-text.mjs";
import { applyDecisions } from "./decisions.mjs";
import { t } from "./i18n.mjs";
import { esc } from "./lib/html.mjs";
import { TOPICS, botUrl, describeId, isPostId, parseStart, refOf, startParam } from "./links.mjs";

const LANGS = Object.keys(T);
const PER_PERSON = 5; // сообщений от одного человека за один разговор
const TALK = 10 * 6e4;
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (all, key) => vars[key] ?? all);
const link = (url, text) => `<a href="${esc(url)}">${esc(text)}</a>`;
const cut = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

/** Код вместо номера человека: без токена бота по нему никого не узнать. */
export const personCode = (token, id) => createHmac("sha256", token).update(String(id)).digest("hex").slice(0, 20);

/**
 * site, siteUrl, sources — настройки; owner — chat_id редактора; api — вызов Telegram;
 * store — { hidden: {tweets, authors, polls}, blocked: Set, log: [] }; в log попадают решения редактора (src/decisions.mjs);
 * snapshot() — свежая выжимка сайта (data/bot.json) или null; nextPoll(hidden) — опрос, который выйдет следующим, или null;
 * dropPoll(id) — убрать из канала опрос по скрытому посту: { url, deleted } или null;
 * people — память о текущих разговорах; instant — бот отвечает сразу, а не раз в несколько минут.
 */
export function createBot({ site, siteUrl, sources, owner, token, api, store, snapshot, nextPoll = async () => null, dropPoll = async () => null, today, people = new Map(), instant = false }) {
  // О человеке помним, пока идёт разговор: десять минут тишины — и начинаем заново.
  const person = (id) => {
    const now = Date.now();
    if (people.size > 500) for (const [key, p] of people) if (now - p.at > TALK) people.delete(key);
    const known = people.get(id);
    if (!known || now - known.at > TALK) people.set(id, { sent: 0, lang: known?.lang || "", pending: null, acked: new Set(), at: now });
    return people.get(id);
  };
  const isOwner = (from) => String(from?.id) === String(owner);
  const mark = (lang, topic, ref) => botUrl(site, startParam({ lang, topic, id: ref?.id, date: ref?.date }));
  const send = (chat, text, extra = {}) => api("sendMessage", { chat_id: chat, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra });
  const keyboard = (lang) => { const b = BUTTONS[lang]; return { keyboard: [[b.now, b.opinions], [b.r, b.e], [b.s, b.o]].map((row) => row.map((text) => ({ text }))), resize_keyboard: true }; };
  const page = (path) => `${siteUrl}${path}`;

  // ── язык и смысл сообщения ──
  const button = (text) => { for (const lang of LANGS) for (const [action, label] of Object.entries(BUTTONS[lang])) if (label === text) return { lang, action }; return null; };
  function langOf(msg, known) {
    if (LANGS.includes(known)) return known;
    const words = (msg.text || "").replace(/https?:\S+|\/\w+/g, "");
    if (/[\u0531-\u0587]/.test(words)) return "hy";
    if (/[а-яё]/i.test(words)) return "ru";
    const own = String(msg.from?.language_code || "").slice(0, 2);
    return LANGS.includes(own) ? own : site.defaultLanguage;
  }
  /** Первая спрятанная ссылка в сообщении бота. Текст читателя таких ссылок содержать не может: он экранирован. */
  const hiddenLink = (msg) => (msg?.from?.is_bot ? (msg.entities || []).find((e) => e.type === "text_link")?.url || "" : "").split("?start=")[1] || "";
  const addressee = (msg) => { const m = hiddenLink(msg).match(/^to-(\d+)-([a-z]{2})-([a-z])$/); return m && { chat: Number(m[1]), lang: m[2], topic: m[3] }; };

  // ── сводки, общие для всех ──
  async function showNow(chat, lang) {
    const s = await snapshot();
    if (!s?.top?.[lang]?.length) return send(chat, T[lang].noData, { reply_markup: keyboard(lang) });
    const heat = s.heat ? `🔥 <b>${esc(fill(T[lang].heat, { n: s.heat.level, word: t(lang, `heat${s.heat.stage}`).toLocaleLowerCase(lang) }))}</b>\n\n` : "";
    const list = s.top[lang].slice(0, 5).map((x, i) => `${i + 1}. ${link(x.url, x.title)}\n${esc(x.sources)}`).join("\n\n");
    return send(chat, `${heat}${esc(T[lang].top)}\n\n${list}`, { reply_markup: { inline_keyboard: [[{ text: T[lang].site, url: page(`/${lang}/`) }]] } });
  }
  async function showOpinions(chat, lang) {
    const s = await snapshot();
    if (!s?.opinions?.[lang]?.length) return send(chat, T[lang].noData, { reply_markup: keyboard(lang) });
    const list = s.opinions[lang].slice(0, 4).map((o) => `<b>${esc(o.who)}</b>\n${esc(o.quote)}\n${link(o.url, T[lang].vote)}`).join("\n\n");
    return send(chat, `🗣 ${esc(T[lang].opinions)}\n\n${list}`, { reply_markup: { inline_keyboard: [[{ text: T[lang].all, url: page(`/${lang}/resonance/`) }]] } });
  }

  // ── карточка обращения для редактора ──
  function actions(ref, topic) {
    const fits = (data) => Buffer.byteLength(data) <= 64;
    const rows = [];
    if (ref?.id && fits(`h:${ref.id}`)) rows.push([{ text: "🗑 Скрыть пост", callback_data: `h:${ref.id}` }]);
    if (ref?.org && ["r", "e", ""].includes(topic)) rows.push([{ text: cut(`🚫 Скрыть источник: ${ref.name}`, 60), callback_data: `a:${ref.org}` }]);
    if (topic) rows.push([topic === "r" ? { text: "Отказать", callback_data: "no" } : { text: "👍 Поблагодарить", callback_data: "ok" }, { text: "⛔ Заблокировать", callback_data: "block" }]);
    return { inline_keyboard: rows };
  }
  const about = (ref) => {
    if (!ref) return "";
    const own = ref.id && ref.date ? link(page(`/ru/p/${ref.date}/${ref.id}/`), "на сайте") : "";
    const original = ref.url ? link(ref.url, "оригинал") : "";
    return `${[ref.name && esc(ref.name), original, own].filter(Boolean).join(" · ") || esc(ref.id)}\n`;
  };
  async function deliver(msg, lang, topic, ref, text) {
    const who = cut([msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ").replace(/\s+/g, " "), 60) || "Без имени";
    const head = `<b><a href="${esc(botUrl(site, `to-${msg.chat.id}-${lang}-${topic}`))}">${EDITOR.title[topic]}</a></b> · ${esc(who)}${msg.from.username ? ` @${esc(msg.from.username)}` : ""} · ${lang}`;
    await send(owner, `${head}\n${about(ref)}\n${text ? esc(cut(text, 3000)) : "<i>без пояснений</i>"}`, {
      reply_markup: actions(ref, topic), ...(ref?.url ? { link_preview_options: { url: ref.url, prefer_small_media: true } } : {}),
    });
  }

  // ── читатель ──
  async function ask(chat, lang, topic, ref) {
    person(chat).pending = { topic, ref };
    const hint = `<a href="${esc(mark(lang, topic, ref))}">\u200b</a>`;
    const text = ref?.id && topic === "e" ? fill(T[lang].askPost, { mark: esc(mark(lang, topic, ref)) }) : `${hint}${esc(T[lang].ask[topic])}`;
    return send(chat, text, { reply_markup: { force_reply: true } });
  }
  async function take(msg, lang, topic, ref, text) {
    const chat = msg.chat.id;
    const p = person(chat);
    if (p.sent >= PER_PERSON) { if (p.sent++ === PER_PERSON) await send(chat, esc(T[lang].tooMany)); return; }
    p.sent++;
    p.at = Date.now();
    p.pending = { topic, ref }; // следующее сообщение без темы — продолжение этого разговора
    await deliver(msg, lang, topic, ref, text);
    const key = `${topic}:${ref?.id || ""}`;
    if (p.acked.has(key)) return;
    p.acked.add(key);
    await send(chat, topic === "r" ? fill(T[lang].took.r, { mark: esc(mark(lang, topic, ref)) }) : esc(T[lang].took[topic]), { reply_markup: keyboard(lang) });
  }
  async function onReader(msg) {
    const chat = msg.chat.id;
    if (store.blocked.has(personCode(token, chat))) return;
    const p = person(chat);
    const text = (msg.text || "").trim();
    if (!text) { await send(chat, esc(T[langOf(msg, p.lang)].textOnly)); return; }
    const [, command = "", arg = ""] = text.match(/^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/) || [];
    const start = command === "start" ? parseStart(arg.trim()) : null;
    if (start) {
      const lang = p.lang = langOf(msg, start.lang);
      const ref = start.id ? { ...describeId(start.id, sources), date: start.date } : null;
      // Просьбу убрать пост передаём сразу: человек уже показал, о каком посте речь.
      if (ref && start.topic === "r") return take(msg, lang, "r", ref, "");
      return ask(chat, lang, start.topic, ref);
    }
    const pressed = button(text);
    if (LANGS.includes(command)) p.lang = command;
    const lang = langOf(msg, pressed?.lang || p.lang);
    const action = pressed?.action || (LANGS.includes(command) ? "hello" : COMMANDS[command]);
    if (pressed) p.lang = lang;
    if (action === "now") return showNow(chat, lang);
    if (action === "opinions") return showOpinions(chat, lang);
    if (action === "privacy") return send(chat, esc(T[lang].privacy), { reply_markup: { inline_keyboard: [[{ text: t(lang, "privacy"), url: page(`/${lang}/privacy/`) }]] } });
    if (TOPICS.includes(action)) return ask(chat, lang, action, null);
    if (action === "hello" || command) return send(chat, `${esc(T[lang].hello)}\n\n${instant ? "" : `<i>${esc(T[lang].slow)}</i>\n\n`}${LANGS.filter((l) => l !== lang).map((l) => `/${l} ${T[lang].commands[l]}`).join("   ")}`, { reply_markup: keyboard(lang) });
    // Обычный текст: ответ на вопрос бота, продолжение разговора или новое обращение.
    const before = parseStart(hiddenLink(msg.reply_to_message)) || null;
    const context = before ? { topic: before.topic, ref: before.id ? { ...describeId(before.id, sources), date: before.date } : null } : p.pending;
    return take(msg, langOf(msg, p.lang || before?.lang), context?.topic || "w", refOf(text, sources) || context?.ref || null, text);
  }

  // ── редактор ──
  const card = (ref) => send(owner, `<b>Пост на сайте</b>\n${about(ref)}`, { reply_markup: actions(ref, ""), ...(ref.url ? { link_preview_options: { url: ref.url, prefer_small_media: true } } : {}) });
  const change = (list, value, on) => {
    const decision = { list, value, on };
    if (applyDecisions(store, [decision]).changed) store.log.push(decision);
  };
  const nameOfSource = (org) => sources.publishers.find((p) => p.id === org)?.name || org;
  async function showPoll() {
    if (!site.poll?.enabled || !site.social.telegramChannel) return send(owner, "Опросы выключены в настройках сайта.");
    if (store.hidden.polls.includes(today())) return send(owner, "Сегодня опроса не будет: вы его отменили.", { reply_markup: { inline_keyboard: [[{ text: "↩️ Вернуть опрос", callback_data: `pu:${today()}` }]] } });
    const plan = await nextPoll(store.hidden);
    if (!plan) return send(owner, "Подходящего мнения для опроса нет или сегодняшний опрос уже вышел.");
    return send(owner, `🗳 <b>Следующий опрос</b>, выйдет после ${site.poll.hour}:00:\n\n${esc(plan.question)}`, { reply_markup: { inline_keyboard: pollButtons(plan.post.id, today()) } });
  }
  async function showStatus() {
    const s = await snapshot();
    if (!s) return send(owner, `Сайт не отвечает или ещё не опубликован: ${esc(siteUrl)}`);
    const minutes = Math.round((Date.now() - Date.parse(s.at)) / 6e4);
    const lines = [`<b>Сайт работает</b>`, `Лента обновлена ${minutes < 90 ? `${minutes} мин назад` : `${Math.round(minutes / 60)} ч назад`}`, `Источники: ответили ${s.state.ok} из ${s.state.total}`,
      s.state.failed.length ? `Молчат: ${esc(s.state.failed.slice(0, 8).join(", "))}${s.state.failed.length > 8 ? " и другие" : ""}` : "", s.heat ? `Накал: ${s.heat.level} из 10` : "",
      `Скрыто: постов ${store.hidden.tweets.length}, источников ${store.hidden.authors.length}`];
    return send(owner, lines.filter(Boolean).join("\n"), { reply_markup: { inline_keyboard: [[{ text: "Сайт", url: page("/") }, { text: "Студия", url: page(`/${site.studioPath}/`) }], ...(site.repo ? [[{ text: "Работа робота", url: `https://github.com/${site.repo}/actions` }]] : [])] } });
  }
  const showHidden = () => {
    const rows = [...store.hidden.authors.slice(-10).map((a) => [{ text: cut(`↩️ ${nameOfSource(a)}`, 60), callback_data: `au:${a}` }]), ...store.hidden.tweets.slice(-15).map((id) => [{ text: cut(`↩️ ${id}`, 60), callback_data: `u:${id}` }])].filter(([b]) => Buffer.byteLength(b.callback_data) <= 64);
    return send(owner, rows.length ? "Скрыто с сайта. Нажмите, чтобы вернуть:" : "Ничего не скрыто.", rows.length ? { reply_markup: { inline_keyboard: rows } } : {});
  };
  async function answer(to, text) {
    const L = LANGS.includes(to.lang) ? to.lang : site.defaultLanguage;
    try {
      await send(to.chat, `<b><a href="${esc(mark(L, to.topic === "r" ? "r" : "w"))}">${esc(T[L].editor)}</a></b>\n\n${esc(cut(text, 3500))}`, { reply_markup: keyboard(L) });
      return true;
    } catch (error) { if (error.code === 403 || error.code === 400) return false; throw error; }
  }
  async function onOwner(msg) {
    const text = (msg.text || "").trim();
    const to = addressee(msg.reply_to_message);
    if (to && !text.startsWith("/")) {
      if (!text) return send(owner, "Читателю можно отправить только текст.");
      return send(owner, await answer(to, text) ? "✓ Ответ отправлен" : "Не дошло: читатель закрыл бота.", { reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } });
    }
    const [, command = "", arg = ""] = text.match(/^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/) || [];
    const start = parseStart(arg.trim());
    if (start?.id) return card({ ...describeId(start.id, sources), date: start.date });
    const lang = langOf({ text: "" }, "ru");
    if (command === "status") return showStatus();
    if (command === "poll") return showPoll();
    if (command === "hidden") return showHidden();
    if (command === "now") return showNow(owner, lang);
    if (command === "opinions") return showOpinions(owner, lang);
    const ref = command ? null : refOf(text, sources);
    if (ref?.id || ref?.org) return card(ref);
    return send(owner, EDITOR.help, { reply_markup: { remove_keyboard: true } });
  }

  // ── кнопки под сообщениями редактора ──
  async function onButton(q) {
    const done = (text = "") => api("answerCallbackQuery", { callback_query_id: q.id, ...(text ? { text } : {}) }).catch(() => {}); // старое нажатие подтвердить уже нельзя — не беда
    if (!isOwner(q.from) || !q.message) return done();
    const [code, ...rest] = String(q.data).split(":");
    const value = rest.join(":");
    const to = addressee(q.message);
    /** Итог дописываем в само обращение, чтобы было видно, что уже решено. */
    const finish = async (note, rows = []) => {
      const { chat, message_id, text, entities } = q.message;
      if (text) await api("editMessageText", { chat_id: chat.id, message_id, text: `${text}\n\n${note}`, entities, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows } });
      else await send(owner, esc(note));
    };
    /** Убирает кнопки опроса, остальные (например, ссылки утренней сводки) оставляет. */
    const dropButtons = () => api("editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: (q.message.reply_markup?.inline_keyboard || []).map((row) => row.filter((b) => !b.callback_data)).filter((row) => row.length) } });
    const tell = async (key) => (to ? ((await answerPlain(to, key)) ? " Читателю сообщили." : " Читатель закрыл бота, сообщить не вышло.") : "");
    await done();
    if (code === "h" && isPostId(value)) {
      change("tweets", value, true);
      const poll = await dropPoll(value);
      if (poll) change("polls", poll.url, true);
      return finish(`✓ Пост скрыт, с сайта пропадёт минут через пятнадцать.${poll?.deleted ? " Опрос по нему из канала удалён." : ""}${to?.topic === "r" ? await tell("removed") : ""}`, [[{ text: "↩️ Вернуть пост", callback_data: `u:${value}` }]]);
    }
    if (code === "a" && /^[\w-]+$/.test(value)) {
      change("authors", value, true);
      return finish(`✓ Источник скрыт: ${nameOfSource(value)}.${to?.topic === "r" ? await tell("sourceRemoved") : ""}`, [[{ text: "↩️ Вернуть источник", callback_data: `au:${value}` }]]);
    }
    if (code === "u") { change("tweets", value, false); return finish("↩️ Пост возвращается на сайт."); }
    if (code === "au") { change("authors", value, false); return finish(`↩️ Источник возвращается на сайт: ${nameOfSource(value)}.`); }
    if (code === "no") return finish(`✗ Отказано.${await tell("rejected")}`);
    if (code === "ok") return finish(`✓ Прочитано.${await tell("thanks")}`);
    if (code === "block" && to) { change("blocked", personCode(token, to.chat), true); return finish("⛔ Заблокирован: его сообщения больше не придут.", [[{ text: "↩️ Разблокировать", callback_data: "unblock" }]]); }
    if (code === "unblock" && to) { change("blocked", personCode(token, to.chat), false); return finish("↩️ Разблокирован."); }
    if (code === "p" && isPostId(value)) { change("polls", value, true); await dropButtons(); return showPoll(); }
    if (code === "pd" && /^\d{4}-\d\d-\d\d$/.test(value)) { change("polls", value, true); await dropButtons(); return showPoll(); }
    if (code === "pu") { change("polls", value, false); await dropButtons(); return showPoll(); }
    return undefined;
  }
  async function answerPlain(to, key) {
    const L = LANGS.includes(to.lang) ? to.lang : site.defaultLanguage;
    try { await send(to.chat, esc(T[L][key]), { reply_markup: keyboard(L) }); return true; } catch (error) { if (error.code === 403 || error.code === 400) return false; throw error; }
  }

  return {
    async handle(update) {
      if (update.callback_query) return onButton(update.callback_query);
      const msg = update.message;
      if (!msg || msg.chat?.type !== "private" || msg.from?.is_bot) return undefined;
      return isOwner(msg.from) ? onOwner(msg) : onReader(msg);
    },
  };
}

/** Кнопки под опросом, который ещё не вышел. */
export const pollButtons = (id, date) => [[{ text: "🔁 Другой опрос", callback_data: `p:${id}` }, { text: "Сегодня без опроса", callback_data: `pd:${date}` }]];
