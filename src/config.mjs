import { siteAddress } from "./address.mjs";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import site from "../site.config.mjs";
import sourceConfig from "../sources.config.mjs";
import { expandSources } from "./sources.mjs";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Подхватываем .env для локального запуска (в GitHub ключи приходят из секретов). */
export function loadDotEnv(file = resolve(ROOT, ".env")) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^["']|["']$/g, "");
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

const sources = expandSources(sourceConfig);

export function loadConfig(env = process.env) {
  loadDotEnv();
  // На GitHub имя репозитория всегда известно самому роботу: переименование не требует правок.
  const repo = env.GITHUB_REPOSITORY || site.repo;
  const siteUrl = (env.SITE_URL || siteAddress({ ...site, repo }) || "http://localhost:4173").replace(/\/+$/, "");
  return {
    site: { ...site, repo },
    sources,
    siteUrl,
    // Адрес для картинок. При просмотре на своём компьютере — тот, по которому сайт открывают все.
    address: (/\/\/(?:localhost|127\.|\[::1\])/.test(siteUrl) && siteAddress({ ...site, repo }) || siteUrl).replace(/^https?:\/\//, ""),
    dataDir: resolve(ROOT, env.DATA_DIR || "data"),
    distDir: resolve(ROOT, env.DIST_DIR || "dist"),
    // pretty: ссылки вида /ru/archive/ (для хостинга); explicit: /ru/archive/index.html (для превью)
    linkStyle: env.LINK_STYLE === "explicit" ? "explicit" : "pretty",
    // Превью: меньше страниц и картинок, чтобы собрать быстро.
    preview: env.PREVIEW === "1",
  };
}
