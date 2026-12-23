// Разворачивает бота и часы проекта в Cloudflare (бесплатный тариф).
//
//   npm run cloudflare             подключить или обновить
//   npm run cloudflare -- --off    отключить бота; часы продолжат запускать обновления сайта
//
// Перед первым запуском скопируй в буфер обмена ключ GitHub (ссылку на его создание команда напечатает сама).
// Ключи уходят в секреты Cloudflare напрямую: в файлы, на экран и в журнал они не попадают.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, loadConfig } from "../src/config.mjs";
import { sleep } from "../src/lib/pool.mjs";
import { telegram } from "../src/lib/telegram.mjs";

const { site } = loadConfig();
const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
const stop = (text) => { console.error(`\n✗ ${text}`); process.exit(1); };
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) stop("В .env нет TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID. Проверь: npm run bot:check");
if (!site.repo) stop("Сайт ещё не на GitHub: npm run bootstrap");
const api = telegram(TELEGRAM_BOT_TOKEN);

if (process.argv.includes("--off")) {
  await api("setWebhook", { url: "" });
  console.log("Бот отключён от Cloudflare. Сообщения ждут в Telegram сутки, забрать их: npm run bot. Включить снова: npm run cloudflare");
  process.exit(0);
}

const DIR = join(ROOT, "cloudflare");
const scratch = mkdtempSync(join(tmpdir(), "reverb-cf-"));
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_OUTPUT_FILE_PATH: join(scratch, "out.ndjson") };
for (const name of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "GH_TOKEN"]) delete env[name]; // инструменту Cloudflare они не нужны
const TOOL = ["--yes", "wrangler@4.177.0"];
const wrangler = (args, options = {}) => spawnSync("npx", [...TOOL, ...args], { cwd: DIR, env, encoding: "utf8", stdio: "inherit", ...options });

// ── 1. ключ GitHub ──
const owner = site.repo.split("/")[0];
const link = `https://github.com/settings/personal-access-tokens/new?name=reverb-cloudflare&description=${encodeURIComponent("Запуск робота reverb")}&target_name=${owner}&expires_in=365&actions=write`;
const clipboard = () => { try { return execFileSync("pbpaste", { encoding: "utf8" }); } catch { return ""; } };
const key = (process.env.GITHUB_ROBOT_TOKEN || clipboard()).match(/\bgithub_pat_\w{50,}\b/)?.[0];
const github = (path, options = {}) => fetch(`https://api.github.com/repos/${site.repo}/${path}`, { ...options, headers: { authorization: `Bearer ${key}`, accept: "application/vnd.github+json", "user-agent": "reverb-setup" }, signal: AbortSignal.timeout(30000) });
if (key) {
  // Пустой список решений: робот запустится и ничего не изменит. Так проверяем, что ключу хватает прав.
  const res = await github("actions/workflows/bot.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main", inputs: { decisions: "[]" } }) });
  if (!res.ok) stop(`Ключ GitHub не подошёл (ответ ${res.status}). При создании нужны: владелец ${owner}, доступ к репозиторию ${site.repo}, право Actions — Read and write.\n  ${link}`);
  console.log("1/4 Ключ GitHub работает: может запускать робота");
}

// ── 2. вход в Cloudflare ──
const who = wrangler(["whoami"], { stdio: ["ignore", "pipe", "pipe"] });
if (who.error || !`${who.stdout}`.includes("logged in")) {
  console.log("2/4 Открываю браузер: войди в Cloudflare и нажми Allow");
  if (wrangler(["login", "--scopes", "account:read", "user:read", "workers:write", "workers_scripts:write"]).status) stop("Войти в Cloudflare не получилось. Запусти команду ещё раз.");
} else console.log("2/4 Вход в Cloudflare уже выполнен");

if (!key) {
  const known = wrangler(["secret", "list"], { stdio: ["ignore", "pipe", "pipe"] });
  if (!`${known.stdout}`.includes("GITHUB_TOKEN")) stop(`Нужен ключ GitHub. Создай его, скопируй и запусти команду снова:\n  ${link}\n  Repository access → Only select repositories → ${site.repo}`);
  console.log("    Ключ GitHub уже сохранён в Cloudflare");
}

// ── 3. программа и секреты ──
if (wrangler(["deploy"]).status) stop("Программа не загрузилась. Текст ошибки — выше.");
const out = existsSync(env.WRANGLER_OUTPUT_FILE_PATH) ? readFileSync(env.WRANGLER_OUTPUT_FILE_PATH, "utf8") : "";
const address = out.match(/https:\/\/[\w.-]+\.workers\.dev/)?.[0];
rmSync(scratch, { recursive: true, force: true });
if (!address) stop("Cloudflare не сообщил адрес программы. Запусти команду ещё раз.");
const WEBHOOK_SECRET = randomBytes(32).toString("hex");
const secrets = { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, WEBHOOK_SECRET, ...(key ? { GITHUB_TOKEN: key } : {}) };
if (wrangler(["secret", "bulk"], { input: JSON.stringify(secrets), stdio: ["pipe", "ignore", "inherit"] }).status) stop("Секреты не сохранились. Запусти команду ещё раз.");
if (key && !process.env.GITHUB_ROBOT_TOKEN) execFileSync("pbcopy", { input: "" });
console.log(`3/4 Программа загружена, секретов: ${Object.keys(secrets).length}`);

// ── 4. Telegram → Cloudflare ──
let ready = false;
for (let i = 0; i < 20 && !ready; i++) {
  // Новый адрес появляется не сразу. Без верного ключа программа должна отвечать отказом.
  ready = await fetch(`${address}/telegram`, { method: "POST", body: "{}", signal: AbortSignal.timeout(10000) }).then((r) => r.status === 403, () => false);
  if (!ready) await sleep(3000);
}
if (!ready) stop("Программа загружена, но пока не отвечает. Подожди пару минут и запусти команду ещё раз.");
const connected = (await api("getWebhookInfo")).url === `${address}/telegram`;
await api("setWebhook", { url: `${address}/telegram`, secret_token: WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], max_connections: 10 });
execFileSync(process.execPath, [join(ROOT, "scripts/bot.mjs"), "--setup"], { stdio: "ignore" });
if (!connected) await api("sendMessage", { chat_id: TELEGRAM_CHAT_ID, text: "☁️ Бот переехал в Cloudflare и теперь отвечает сразу. Проверьте: /status" });
console.log(`4/4 Telegram ${connected ? "по-прежнему подключён" : "подключён"}\n\nГотово. Напиши боту /status — ответ должен прийти сразу.`);
