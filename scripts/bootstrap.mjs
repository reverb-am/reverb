// Запуск «под ключ»: создаёт репозиторий на GitHub, загружает проект, включает публикацию
// и первое обновление. Нужен один временный токен GitHub (права repo и workflow):
//
//   GH_TOKEN=… npm run bootstrap
//
// Необязательно: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID (хостинг Cloudflare и закрытый репозиторий),
// TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID (утренняя сводка), SOCIALDATA_API_KEY, APIFY_TOKEN (X и Facebook).
//
//   npm run bootstrap -- --check      только показать, что будет загружено; ничего не отправляет
//   npm run bootstrap -- --recreate   удалить репозиторий на GitHub вместе с историей и журналом и создать заново.
//                                     Ключу нужно ещё право delete_repo. Отменить удаление нельзя.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteAddress } from "../src/address.mjs";
import { ROOT, loadDotEnv } from "../src/config.mjs";
import { sleep } from "../src/lib/pool.mjs";
import siteConfig from "../site.config.mjs";

loadDotEnv(); // ключи можно держать в .env: в репозиторий он не попадает, а в секреты GitHub переносится отсюда
const env = process.env;
const checkOnly = process.argv.includes("--check");
const recreate = process.argv.includes("--recreate");
const API = env.GITHUB_API_URL || "https://api.github.com";
const git = (...args) => execFileSync("git", args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: { ...env, GIT_TERMINAL_PROMPT: "0" } }).toString().trim();
const tryGit = (...args) => { try { return git(...args); } catch { return null; } };

// ── 0. что именно уйдёт в репозиторий ──
const ALLOWED = /^(?:\.env\.example|\.gitignore|\.github\/|README\.md|package(?:-lock)?\.json|site\.config\.mjs|sources\.config\.mjs|assets\/|cloudflare\/|data\/|docs\/|scripts\/|src\/|test\/)/;
// Список собираем во временном хранилище: проверка не создаёт репозиторий в папке проекта.
const scratch = mkdtempSync(join(tmpdir(), "reverb-check-"));
const probe = ["--git-dir", scratch, "--work-tree", ROOT, "-c", "core.quotepath=off"];
let staged;
try {
  git("init", "-q", "--bare", scratch);
  git(...probe, "add", "-A");
  staged = git(...probe, "ls-files").split("\n").filter(Boolean);
} finally { rmSync(scratch, { recursive: true, force: true }); }
const foreign = staged.filter((file) => !ALLOWED.test(file));
const secret = staged.filter((file) => /(?:^|\/)\.env(?!\.example$)|\.pem$|\.key$/i.test(file));
if (foreign.length || secret.length) {
  throw new Error(`В репозиторий попали бы посторонние файлы — остановлено:\n  ${[...secret, ...foreign].slice(0, 15).join("\n  ")}\nДобавь их в .gitignore и запусти снова.`);
}
const folders = staged.reduce((acc, file) => { const key = file.includes("/") ? `${file.split("/")[0]}/` : file; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
console.log(`Будет загружено файлов: ${staged.length}\n  ${Object.entries(folders).map(([k, n]) => `${k}${n > 1 ? ` ${n}` : ""}`).join(", ")}`);

const hasCloudflare = Boolean(env.CLOUDFLARE_API_TOKEN && env.CLOUDFLARE_ACCOUNT_ID);
const PRIVATE = env.REPO_PRIVATE === "1" || (hasCloudflare && env.REPO_PRIVATE !== "0");
if (PRIVATE && !hasCloudflare) throw new Error("Закрытый репозиторий требует хостинга Cloudflare: бесплатный GitHub Pages работает только из открытого");
console.log(PRIVATE ? "Репозиторий будет закрытым, сайт — на Cloudflare Pages." : "Репозиторий будет ОТКРЫТЫМ (код, список источников и собранные дни видны всем), сайт — на GitHub Pages.");
if (checkOnly) process.exit(0);

const TOKEN = env.GH_TOKEN;
if (!TOKEN) throw new Error("Нужен GH_TOKEN: GitHub → Settings → Developer settings → Personal access tokens (classic), права repo и workflow");
const NAME = env.REPO_NAME || "reverb";
if (!/^[\w.-]{1,90}$/.test(NAME)) throw new Error("REPO_NAME: только латиница, цифры, точка, дефис и подчёркивание");

async function gh(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "reverb-bootstrap" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, ok: res.ok, data: text ? JSON.parse(text) : {} };
}
const must = (r, what) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`); return r.data; };
// Токен отдаём git через помощник из окружения: его нет ни в адресе, ни в .git/config, ни в тексте ошибок.
const auth = ["-c", "credential.helper=", "-c", "credential.helper=!f() { echo username=x-access-token; echo \"password=$GH_TOKEN\"; }; f"];

const login = must(await gh("GET", "/user"), "Проверка токена").login;
// Проект уже живёт в репозитории — остаёмся в нём, даже если он принадлежит организации, а не самому владельцу токена.
const repo = siteConfig.repo || `${env.REPO_OWNER || login}/${NAME}`;
const owner = repo.split("/")[0];
const home = owner.toLowerCase() === login.toLowerCase() ? "/user/repos" : `/orgs/${owner}/repos`;

// ── удаление: только если всё, что есть на GitHub, есть и здесь ──
if (recreate) {
  if (!siteConfig.repo) throw new Error("Пересоздавать нечего: проекта ещё нет на GitHub");
  const granted = (await fetch(`${API}/user`, { headers: { Authorization: `Bearer ${TOKEN}`, "User-Agent": "reverb-bootstrap" }, signal: AbortSignal.timeout(30000) })).headers.get("x-oauth-scopes") || "";
  for (const scope of ["repo", "workflow", "delete_repo"]) if (!granted.split(/,\s*/).includes(scope)) throw new Error(`Ключу не хватает права ${scope}. Создай новый: https://github.com/settings/tokens/new?scopes=repo,workflow,delete_repo&description=reverb-recreate`);
  for (const name of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"]) if (!env[name]) throw new Error(`В .env нет ${name}: новый репозиторий остался бы без бота`);
  if ((await gh("GET", `/repos/${repo}`)).status === 200) {
    git(...auth, "fetch", "-q", "origin", "main");
    if (tryGit("merge-base", "--is-ancestor", "FETCH_HEAD", "HEAD") === null) throw new Error("На GitHub есть записи, которых нет здесь. Сначала: git pull");
    if (git("status", "--porcelain")) throw new Error("Есть несохранённые правки. Сначала сохрани их: git commit");
    const busy = must(await gh("GET", `/repos/${repo}/actions/runs?per_page=20`), "Журнал робота").workflow_runs.filter((r) => r.status !== "completed");
    if (busy.length) throw new Error("Робот сейчас работает. Подожди пару минут и запусти команду снова.");
    const gone = await gh("DELETE", `/repos/${repo}`);
    if (gone.status !== 204) must({ ...gone, ok: false }, "Удаление репозитория");
    for (let i = 0; i < 20 && (await gh("GET", `/repos/${repo}`)).status !== 404; i++) await sleep(1500);
    console.log(`0/5 Старый репозиторий ${repo} удалён вместе с историей и журналом`);
  }
}

// ── 1. репозиторий ──
let created = await gh("POST", home, { name: NAME, private: PRIVATE, description: "reverb — о чём говорит армянский интернет", has_wiki: false, has_projects: false });
// Сразу после удаления имя бывает занято ещё несколько секунд.
for (let i = 0; recreate && created.status === 422 && i < 10; i++) { await sleep(3000); created = await gh("POST", home, { name: NAME, private: PRIVATE, description: "reverb — о чём говорит армянский интернет", has_wiki: false, has_projects: false }); }
if (recreate && !created.ok) must(created, "Репозиторий удалён, но новый не создался. Запусти: npm run bootstrap");
if (created.ok) console.log(`1/5 Создан репозиторий ${repo}`);
else if (created.status === 422) console.log(`1/5 Репозиторий ${repo} уже есть — обновляю`);
else must(created, "Создание репозитория");

// ── 2. код: поверх того, что уже накопил робот, а не вместо него ──
if (!existsSync(join(ROOT, ".git"))) git("init", "-q", "-b", "main");
git("config", "user.name", "reverb-bootstrap");
git("config", "user.email", "bootstrap@users.noreply.github.com");
const remote = `https://github.com/${repo}.git`;
if (tryGit("remote", "get-url", "origin") === null) git("remote", "add", "origin", remote); else git("remote", "set-url", "origin", remote);
const exists = tryGit(...auth, "fetch", "-q", "origin", "main") !== null;
if (exists) {
  // Настройки могли поправить прямо на GitHub. Молча выбрать одну из версий нельзя.
  const changed = ["site.config.mjs", "sources.config.mjs"].filter((file) => {
    const theirs = tryGit("show", `FETCH_HEAD:${file}`);
    const ours = readFileSync(join(ROOT, file), "utf8").trim();
    return theirs !== null && theirs.replace(/repo: "[^"]*"/, "") !== ours.replace(/repo: "[^"]*"/, "");
  });
  if (changed.length && !["local", "github"].includes(env.KEEP)) {
    throw new Error(`На GitHub другая версия: ${changed.join(", ")}.\nЗапусти с KEEP=github, чтобы оставить правки с GitHub, или с KEEP=local, чтобы заменить их локальными.`);
  }
  git("reset", "-q", "--soft", "FETCH_HEAD");
  // Собранные роботом дни и скрытые посты всегда берём с GitHub.
  tryGit("checkout", "FETCH_HEAD", "--", "data");
  if (env.KEEP === "github") for (const file of changed) git("checkout", "FETCH_HEAD", "--", file);
}
const config = join(ROOT, "site.config.mjs");
writeFileSync(config, readFileSync(config, "utf8").replace(/repo: "[^"]*"/, `repo: "${repo}"`));
git("add", "-A");
if (tryGit("diff", "--cached", "--quiet") === null) git("commit", "-q", "-m", exists ? "reverb: обновление" : "reverb: запуск");
// У только что созданного репозитория первая загрузка иногда падает со сбоем самого GitHub.
for (let attempt = 1; ; attempt++) {
  try { git(...auth, "push", "-q", "-u", "origin", "HEAD:main"); break; } catch (error) {
    if (attempt === 5) throw new Error(`Код не загрузился: ${String(error.stderr || error.message).trim().split("\n")[0]}. Запусти ещё раз: npm run bootstrap`);
    console.log(`    GitHub не принял код, пробую ещё раз (${attempt} из 4)`);
    await sleep(attempt * 4000);
  }
}
console.log("2/5 Код загружен");

// ── 3. ключи (шифруются открытым ключом репозитория) и настройки ──
const SECRETS = ["SOCIALDATA_API_KEY", "X_API_KEY", "APIFY_TOKEN", "META_ACCESS_TOKEN", "THREADS_ACCESS_TOKEN", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"].filter((name) => env[name]);
if (SECRETS.length) {
  const sodium = (await import("libsodium-wrappers")).default;
  await sodium.ready;
  const key = must(await gh("GET", `/repos/${repo}/actions/secrets/public-key`), "Ключ для секретов");
  const base64 = sodium.base64_variants.ORIGINAL;
  for (const name of SECRETS) {
    const sealed = sodium.crypto_box_seal(sodium.from_string(env[name]), sodium.from_base64(key.key, base64));
    must(await gh("PUT", `/repos/${repo}/actions/secrets/${name}`, { encrypted_value: sodium.to_base64(sealed, base64), key_id: key.key_id }), `Ключ ${name}`);
  }
}
console.log(`3/5 Ключи: ${SECRETS.length ? SECRETS.join(", ") : "не нужны — Telegram, YouTube и сайты читаются без них"}`);
const project = env.CF_PROJECT || NAME.toLowerCase();
const customUrl = (env.SITE_URL || (hasCloudflare ? `https://${project}.pages.dev` : "")).replace(/\/+$/, "");
const siteUrl = customUrl || siteAddress({ ...siteConfig, repo });
const VARS = { CUSTOM_URL: customUrl, CF_PROJECT: project, TELEGRAM_LANG: env.TELEGRAM_LANG, X_PROVIDER: env.X_PROVIDER, FACEBOOK_PROVIDER: env.FACEBOOK_PROVIDER, THREADS_PROVIDER: env.THREADS_PROVIDER };
for (const [name, value] of Object.entries(VARS)) {
  if (!value) continue;
  const r = await gh("POST", `/repos/${repo}/actions/variables`, { name, value });
  if (!r.ok) must(await gh("PATCH", `/repos/${repo}/actions/variables/${name}`, { name, value }), `Настройка ${name}`);
}

// ── 4. публикация ──
if (!hasCloudflare) {
  const r = await gh("POST", `/repos/${repo}/pages`, { build_type: "workflow" });
  if (!r.ok && r.status !== 409) must(r, "Включение GitHub Pages");
  if (siteConfig.domain) must(await gh("PUT", `/repos/${repo}/pages`, { cname: siteConfig.domain }), "Свой домен");
}
console.log(`4/5 Публикация: ${hasCloudflare ? "Cloudflare Pages" : "GitHub Pages"} → ${siteUrl}`);

// ── 5. первое обновление ──
must(await gh("POST", `/repos/${repo}/actions/workflows/daily.yml/dispatches`, { ref: "main", ...(siteConfig.repo ? { inputs: { live: "true" } } : {}) }) /* первый запуск собирает и итоги дня, повторный — только ленту */, "Запуск обновления");
console.log(`5/5 Обновление запущено.

  Сайт (через несколько минут): ${siteUrl}/
  Студия:                       ${siteUrl}/studio/
  Ход работы:                   https://github.com/${repo}/actions

Теперь отзови токен: GitHub → Settings → Developer settings → Personal access tokens.`);
