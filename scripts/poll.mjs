// Опрос дня в Telegram-канале проекта.
//
//   npm run poll:check         всё ли готово: бот, канал, права (ничего не публикует)
//   npm run poll -- --dry-run  показать сегодняшний опрос, ничего не публикуя
//   npm run poll               опубликовать, если сегодня опроса ещё не было
//   … -- --due                 то же, но не раньше часа из site.config.mjs → poll.hour (так запускает робот)
//
// Нужны: site.config.mjs → social.telegramChannel и секрет TELEGRAM_BOT_TOKEN. Бот — администратор канала.
import { loadConfig } from "../src/config.mjs";
import { loadHidden } from "../src/data.mjs";
import { todayIn } from "../src/lib/dates.mjs";
import { telegram } from "../src/lib/telegram.mjs";
import { channelOf, planPoll, pollLang, readChannel } from "../src/poll-plan.mjs";
import { POLL, loadPolls, mergePolls, pollToday } from "../src/polls.mjs";
import { paths } from "../src/render/context.mjs";

const has = (name) => process.argv.includes(`--${name}`);
const cfg = loadConfig();
const { site } = cfg;
const channel = channelOf(cfg);
const token = process.env.TELEGRAM_BOT_TOKEN;
const lang = pollLang(cfg);
const done = (text, code = 0) => { console.log(text); process.exit(code); };

const bot = telegram(token);

if (has("check")) {
  const lines = [];
  const step = async (label, work, hint) => { try { lines.push(`✓ ${label}${(await work()) || ""}`); return true; } catch (error) { lines.push(`✗ ${label}: ${error.message}\n    ${hint}`); return false; } };
  await step("Канал указан", async () => { if (!/^[A-Za-z]\w{3,31}$/.test(channel)) throw new Error("пусто или неверное имя"); return `: @${channel}`; }, "Впиши имя канала без @ в site.config.mjs → social.telegramChannel");
  if (channel) await step("Канал открыт, итоги видны", async () => { await readChannel(cfg); }, "Канал должен быть публичным, и в нём должно быть хотя бы одно сообщение");
  const ready = await step("Токен бота есть", async () => { if (!token) throw new Error("не задан TELEGRAM_BOT_TOKEN"); }, "Токен выдаёт @BotFather. Скопируй его и выполни npm run token; на GitHub — в секреты. В чат его не присылай");
  if (ready) {
    let me = null;
    await step("Бот отвечает", async () => { me = await bot("getMe"); return `: @${me.username}`; }, "Проверь, что токен скопирован целиком");
    if (me && channel) await step("Бот может публиковать в канале", async () => { const m = await bot("getChatMember", { chat_id: `@${channel}`, user_id: me.id }); if (m.status !== "administrator" || !m.can_post_messages) throw new Error("нет права публиковать"); }, "Канал → Администраторы → добавь бота и разреши «Публикация сообщений»");
  }
  await step("Сайт опубликован", async () => { if (!site.repo) throw new Error("ещё нет"); }, "Опросы начнутся после запуска сайта: npm run bootstrap");
  const bad = lines.some((l) => l.startsWith("✗"));
  done(`${lines.join("\n")}\n${bad ? "Опрос пока не подключён." : `Готово: опрос будет выходить каждый день после ${site.poll.hour}:00 по Еревану.`}`, bad ? 1 : 0);
}

const dry = has("dry-run");
if (!site.poll?.enabled && !dry) done("Опрос выключен: site.config.mjs → poll.enabled.");
if (!channel && !dry) done("Канал не указан (social.telegramChannel) — опрос пропущен.");
if (!site.repo && !dry) done("Сайт ещё не опубликован: кнопка под опросом вела бы в никуда. Сначала npm run bootstrap.");
if (!token && !dry) done("TELEGRAM_BOT_TOKEN не задан — опрос пропущен.");
const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: site.timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
if (has("due") && hour < site.poll.hour) done(`Рано: опрос выходит после ${site.poll.hour}:00.`);

let polls = loadPolls(cfg.dataDir);
if (channel) {
  // Не смогли прочитать канал — не публикуем: лучше пропустить день, чем опубликовать дважды.
  try { polls = mergePolls(polls, await readChannel(cfg)); } catch (error) { if (!dry) done(`Опрос пропущен: канал не читается (${error.message}).`, 1); }
}
if (pollToday(polls, site.timeZone) && !dry) done("Сегодня опрос уже был.");

const hidden = loadHidden(cfg.dataDir);
if (hidden.polls.has(todayIn(site.timeZone)) && !dry) done("Редактор отменил сегодняшний опрос.");
const { choice, day, opinions, why } = planPoll(cfg, { polls, hidden, lang });
if (!choice) done(`${why} — опрос пропущен.`, dry || why.startsWith("Подходящего") ? 0 : 1);
const listed = opinions.slice(0, 12).some((o) => o.posts.includes(choice.post));
const url = `${cfg.siteUrl}${listed ? paths.entry(lang, todayIn(site.timeZone, new Date(choice.post.createdAt)), choice.post.id) : paths.resonance(lang)}`;
const payload = { chat_id: `@${channel}`, question: choice.question, options: choice.options.map((text) => ({ text })), is_anonymous: true, reply_markup: { inline_keyboard: [[{ text: POLL[lang].button, url }]] } };
if (dry) done(`Опрос за ${day.date} (${choice.question.length} знаков):\n${choice.question}\n${choice.options.map((o) => `  ○ ${o}`).join("\n")}\n  [${POLL[lang].button}] → ${url}`);
const sent = await bot("sendPoll", payload);
console.log(`Опрос опубликован: https://t.me/${channel}/${sent.message_id}`);
