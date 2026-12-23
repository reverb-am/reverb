// Кладёт токен бота из буфера обмена в .env, не показывая его. Сначала скопируй токен из чата с @BotFather.
//   npm run token
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/config.mjs";

const token = execFileSync("pbpaste", { encoding: "utf8" }).match(/\b\d{6,12}:[\w-]{30,50}\b/)?.[0];
if (!token) { console.error("В буфере обмена нет токена. Скопируй его из сообщения @BotFather (вида 123456:ABC…) и запусти снова."); process.exit(1); }
const file = join(ROOT, ".env");
const text = existsSync(file) ? readFileSync(file, "utf8") : readFileSync(join(ROOT, ".env.example"), "utf8");
const line = `TELEGRAM_BOT_TOKEN=${token}`;
writeFileSync(file, /^TELEGRAM_BOT_TOKEN=.*$/m.test(text) ? text.replace(/^TELEGRAM_BOT_TOKEN=.*$/m, () => line) : `${text.trimEnd()}\n${line}\n`, { mode: 0o600 });
execFileSync("pbcopy", { input: "" });
console.log("Токен сохранён в .env, буфер обмена очищен. Проверка: npm run poll:check");
