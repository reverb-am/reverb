// Проверка готового сайта без сети: ссылки, якоря, повторы id, стили, данные ленты.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

export function auditSite(directory, siteUrl) {
  const root = resolve(directory);
  const base = new URL(`${siteUrl.replace(/\/$/, "")}/`);
  const errors = [];
  const files = [];
  const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const path = join(dir, e.name); if (e.isDirectory()) walk(path); else files.push(path); } };
  walk(root);
  const known = new Set(files);
  const read = (file) => readFileSync(file, "utf8");
  const label = (file) => relative(root, file).split(sep).join("/");
  const decode = (s) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'");
  const pages = new Map();
  for (const file of files.filter((f) => f.endsWith(".html"))) {
    const html = read(file);
    const ids = new Set();
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) { const id = decode(m[1]); if (ids.has(id)) errors.push(`${label(file)}: повтор id ${id}`); ids.add(id); }
    pages.set(file, { html, ids });
  }
  if (!pages.size) errors.push("Нет HTML-страниц для проверки");

  const botLinks = []; // ссылки, которые бот покажет людям
  const editions = new Map(); // день → посты выпуска
  const feeds = files.filter((f) => f.endsWith(".json") && basename(dirname(f)) === "data");
  for (const file of feeds) {
    try {
      const feed = JSON.parse(read(file));
      if (basename(file) === "now.json") { if (!Number.isFinite(Date.parse(feed.at))) throw new Error("нет времени обновления"); continue; }
      if (basename(file) === "bot.json") {
        const lists = [...Object.values(feed.top || {}), ...Object.values(feed.opinions || {})];
        if (!Number.isFinite(Date.parse(feed.at)) || !Object.values(feed.top || {}).every((l) => l.length) || !feed.state || !Array.isArray(feed.polls?.next) || !Array.isArray(feed.polls.voted)) throw new Error("неверная структура");
        botLinks.push(...lists.flat().map((x) => [x.url, file]));
        for (const part of Object.values(feed.evening || {})) botLinks.push(...[...(part?.drivers || []), ...(part?.quote ? [part.quote] : [])].map((x) => [x.url, file]));
        continue;
      }
      if (feed.version !== 4 || !Array.isArray(feed.stories) || !feed.stories.length || !Array.isArray(feed.authors)) throw new Error("неверная структура");
      for (const s of feed.stories) for (const id of [...s.members, ...Object.values(s.leads)]) if (!feed.posts[id] || !feed.authors[feed.posts[id].a]) throw new Error(`нет поста ${id}`);
      editions.set(basename(file, ".json"), new Set(Object.keys(feed.posts)));
    } catch (error) { errors.push(`${label(file)}: ${error.message}`); }
  }

  // Итоги дня сами открывают любой свой пост по адресу #post-…, даже если он далеко внизу списка.
  const opens = (target, hash) => hash.startsWith("#post-") && editions.get(label(target).match(/^\w+\/d\/([\d-]+)\/index\.html$/)?.[1])?.has(hash.slice(6));
  let links = 0;
  const check = (value, source, anchor = false) => {
    if (!value || /^(?:data:|mailto:|tel:|javascript:)/i.test(value)) return;
    let url;
    try { url = new URL(decode(value), new URL(label(source), base)); } catch { errors.push(`${label(source)}: неверный URL ${value}`); return; }
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    links++;
    let target;
    try { target = resolve(root, decodeURIComponent(url.pathname.slice(base.pathname.length))); } catch { errors.push(`${label(source)}: неверный путь URL`); return; }
    if (target !== root && !target.startsWith(root + sep)) { errors.push(`${label(source)}: путь вне сайта`); return; }
    try { if (statSync(target).isDirectory()) target = join(target, "index.html"); } catch { /* сообщим ниже */ }
    if (!known.has(target)) errors.push(`${label(source)} → отсутствует ${label(target)}`);
    else if (anchor && url.hash && pages.has(target) && !pages.get(target).ids.has(decodeURIComponent(url.hash.slice(1))) && !opens(target, url.hash)) errors.push(`${label(source)} → нет якоря ${label(target)}${url.hash}`);
  };
  for (const [url, file] of botLinks) check(url, file);
  const icons = files.find((f) => basename(f) === "icons.svg");
  const symbols = new Set(icons ? [...read(icons).matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]) : []);
  for (const [file, { html }] of pages) {
    // Только атрибуты тегов: тексты постов не разметка.
    for (const tag of html.matchAll(/<[a-z][^>]*>/gi)) {
      for (const attr of tag[0].matchAll(/\s(href|src|data-feed-url|data-now-url|data-image)="([^"]*)"/g)) {
        check(attr[2], file, attr[1] === "href");
        const symbol = /^<use\b/i.test(tag[0]) && attr[2].split("#")[1];
        if (symbol && !symbols.has(symbol)) errors.push(`${label(file)}: нет значка ${symbol}`);
      }
      if (/\bproperty="og:image"/.test(tag[0])) check(tag[0].match(/\bcontent="([^"]+)"/)?.[1], file);
      if (/\bhttp-equiv="refresh"/.test(tag[0])) check(tag[0].match(/\burl=([^"]+)"/)?.[1] || "/нет-адреса", file, true);
    }
  }
  for (const file of files.filter((f) => f.endsWith(".css"))) for (const m of read(file).matchAll(/url\(["']?([^\s)'";]+)["']?\)/g)) check(m[1], file);
  if (errors.length) throw new Error(`Проверка сайта: ${errors.length} ошибок\n${[...new Set(errors)].slice(0, 30).join("\n")}`);
  return { pages: pages.size, links, feeds: feeds.length };
}
