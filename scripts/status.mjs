// Диагностика без сети и без вывода секретов: что подключено, что собрано, что мешает запуску.
//   npm run status            отчёт
//   npm run status -- --strict  код 2, если публиковать нечего
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../src/config.mjs";
import { paidPlan } from "../src/collect-paid.mjs";
import { loadDays, loadLive } from "../src/data.mjs";

const cfg = loadConfig();
const { sources, site } = cfg;
const plan = paidPlan(sources);
console.log("Источники");
console.log(`  Telegram: ${sources.telegramChannels.length} каналов — без ключа`);
console.log(`  YouTube: ${sources.youtubeChannels.length} каналов — без ключа`);
console.log(`  Сайты: ${sources.webFeeds.length} лент RSS — без ключа`);
for (const [name, p] of Object.entries(plan)) console.log(`  ${name}: ${p.sources} — ${p.ready ? `подключено через ${p.provider}` : "ключа нет (необязательно)"}`);
const confirmed = sources.publishers.filter((p) => p.site).length;
console.log(`  Издателей: ${sources.publishers.length}, подтверждены своим сайтом: ${confirmed}, без указанного автора: ${sources.publishers.filter((p) => p.anonymous).length}`);

const days = loadDays(cfg.dataDir);
const live = loadLive(cfg.dataDir);
console.log("Данные");
console.log(`  Завершённых дней: ${days.length}${days.length ? ` (${days.at(-1).date} … ${days[0].date})` : ""}`);
console.log(`  Лента «сейчас»: ${live ? `обновлена ${live.generatedAt}` : "нет"}`);
const failures = (live || days[0])?.stats?.failures || [];
if (failures.length) console.log(`  В последний раз не ответили: ${failures.map((f) => f.key).join(", ")}`);

console.log("Перед публикацией");
const todo = [
  [Boolean(site.social.telegramBot && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID), "бот для обращений не подключён до конца: npm run bot:check"],
  [Boolean(site.repo), "проект ещё не на GitHub: npm run bootstrap"],
  [!site.poll?.enabled || Boolean(site.social.telegramChannel), "опрос дня ждёт канала: social.telegramChannel, затем npm run poll:check"],
  [!existsSync(join(cfg.dataDir, "..", "operations")) || readdirSync(join(cfg.dataDir, "..")).includes(".gitignore"), "папка operations/ не исключена из репозитория"],
].filter(([ok]) => !ok);
console.log(todo.length ? todo.map(([, text]) => `  ○ ${text}`).join("\n") : "  всё готово");
if (process.argv.includes("--strict") && !days.length && !live) process.exitCode = 2;
