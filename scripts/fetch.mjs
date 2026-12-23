// Сбор данных.
//
//   npm run fetch                      итог вчерашнего дня + лента «сейчас» (последние 24 часа)
//   npm run fetch -- --live            только лента «сейчас» — быстро, робот делает это днём каждые полчаса
//   npm run fetch -- --date 2026-12-21 итог конкретного дня
//   npm run fetch -- --days 7          добрать несколько последних дней (для первого запуска)
//   npm run fetch -- --dry-run         ничего не записывать, только показать итог
//
// Telegram, YouTube и сайты читаются без ключей. X, Facebook и Threads — если заданы ключи, раз в сутки.
import { loadConfig } from "../src/config.mjs";
import { collectOpen } from "../src/collect.mjs";
import { collectPaid, hasPaidKeys } from "../src/collect-paid.mjs";
import { buildEdition } from "../src/edition.mjs";
import { PLATFORMS } from "../src/feed.mjs";
import { leadOf, loadDays, loadHidden, resolveDay } from "../src/data.mjs";
import { MEDIA_DAYS, loadMedia, refreshMedia, saveMedia } from "../src/media.mjs";
import { createTelegramWebClient } from "../src/provider/telegram-web.mjs";
import { hiddenPolls, readHidden, saveHidden, wipeHidden } from "../src/hidden.mjs";
import { channelOf, readChannel } from "../src/poll-plan.mjs";
import { loadPolls, mergePolls, savePolls } from "../src/polls.mjs";
import { heatDrivers } from "../src/heat.mjs";
import { resonance } from "../src/resonance.mjs";
import { risingStories } from "../src/ui/story.mjs";
import { loadRecent, noteRun, noteTop, recall, refusals, saveRecent } from "../src/recent.mjs";
import { isFuller, loadPages, loadProfiles, readJson, rememberPages, saveDay, saveLive, saveProfiles } from "../src/day-store.mjs";
import { addDays, dayWindow, isYmd, todayIn } from "../src/lib/dates.mjs";
import { join } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

const cfg = loadConfig();
const { site, sources } = cfg;
const { rules, budget } = sources;
const now = Date.now();
const today = todayIn(site.timeZone, new Date(now));
const dry = flag("dry-run");
const single = opt("date") || process.env.RANK_DATE || "";
if (single && (!isYmd(single) || single >= today)) throw new Error(`Нужна прошедшая дата ГГГГ-ММ-ДД, получено: ${single}`);
const span = Number(opt("days") || 1);
if (!Number.isInteger(span) || span < 1 || span > 14) throw new Error("--days: от 1 до 14");
const liveOnly = flag("live");
const withLive = !single;
const dates = liveOnly ? [] : single ? [single] : Array.from({ length: span }, (_, i) => addDays(today, i - span));

const windows = dates.map((date) => ({ date, ...dayWindow(date, site.utcOffset) }));
const liveWindow = { start: now - 864e5, end: now + 60e3 };
const window = {
  start: Math.min(...windows.map((w) => w.start), withLive ? liveWindow.start : Infinity),
  end: withLive ? liveWindow.end : Math.max(...windows.map((w) => w.end)),
};
console.log(`Сбор: ${dates.length ? `дни ${dates[0]}${dates.length > 1 ? ` … ${dates.at(-1)}` : ""}` : ""}${dates.length && withLive ? " и " : ""}${withLive ? "лента «сейчас»" : ""}`);

const hidden = loadHidden(cfg.dataDir);
const profiles = loadProfiles(cfg.dataDir);
const pages = loadPages(cfg.dataDir);
const started = Date.now();
const settings = sources.providers.telegramWeb;
// За несколько дней сразу страниц нужно больше.
const deeper = (settings) => ({ ...settings, maxPages: settings.maxPages * Math.max(1, Math.ceil(span * 0.8)) });
const open = await collectOpen({
  sources: { ...sources, providers: { ...sources.providers, telegramWeb: deeper(settings), rss: deeper(sources.providers.rss) } },
  window, profiles, now, log: (m) => console.warn(m),
});
const paid = !liveOnly && hasPaidKeys(sources)
  ? await collectPaid({ cfg, window: windows.at(-1), log: (m) => console.log(m) })
  : { posts: [], report: [], stats: null, partial: false };

const OPEN = ["telegram", "youtube", "web"];
/** Платные площадки читаем раз в сутки; между сборами берём их посты из последнего сохранённого дня. */
function carryOver(window) {
  const have = new Set(paid.posts.map((p) => p.platform));
  const last = readJson(join(cfg.dataDir, "days", `${addDays(today, -1)}.json`), null);
  if (!last || last.version !== 3) return [];
  return Object.values(last.posts)
    .filter((p) => !OPEN.includes(p.platform) && !have.has(p.platform) && Date.parse(p.createdAt) >= window.start)
    .map((p) => ({ ...p, author: last.authors[p.author], metricsKnown: true, isRetweet: Boolean(p.forward) }));
}

const remembered = loadRecent(cfg.dataDir);
const memory = recall({ fresh: open.posts, report: open.report, remembered, publisherOf: sources.publisherOf, now });
const runs = noteRun(remembered.runs, open.report, now);
const report = [...open.report, ...paid.report];
const failed = report.filter((r) => !r.ok);
const byPlatform = (platform) => report.filter((r) => r.key.startsWith(`${platform}:`));
// Один замолчавший канал из сотни — обычный день; площадка целиком или десятая часть списка — неполный выпуск.
// Молчание не страшно, если свежие записи источника мы помним (YouTube бывает недоступен по несколько минут).
const lost = failed.filter((r) => !memory.covered.has(r.key));
const silent = PLATFORMS.filter((p) => byPlatform(p).length && byPlatform(p).every((r) => lost.includes(r)));
const partial = Boolean(paid.partial || silent.length || lost.length > report.length * 0.1);
const baseStats = {
  sources: { total: report.length, ok: report.length - failed.length },
  failures: failed.map(({ key, org, error }) => ({ key, org, error })), silent,
  requests: OPEN.reduce((sum, name) => sum + open.stats[name].calls, 0),
  seconds: Math.round((Date.now() - started) / 100) / 10,
  ...(liveOnly ? {} : { updates: refusals(runs, now) }), // для утренней сводки
  ...(paid.stats ? { paid: paid.stats } : {}), estCostUsd: paid.stats?.estCostUsd || 0, projectedMonthUsd: Math.round((paid.stats?.estCostUsd || 0) * 30 * 100) / 100,
};
const count = (day) => Object.values(day.posts).reduce((a, p) => ((a[p.platform] = (a[p.platform] || 0) + 1), a), {});
const show = (day, label) => {
  const top = resolveDay(day, hidden, { page: site.topN, cap: site.maxPerAuthor }).stories.slice(0, 3)
    .map((s) => `    ${s.score.toFixed(0)} · ${s.voices} изд. · ${day.posts[s.leads.ru || s.leads.any].text.replace(/\s+/g, " ").slice(0, 90)}`);
  console.log(`${label}: ${day.stats.candidates} постов → ${day.stats.storiesTotal} сюжетов, сохранено ${day.stories.length} (реклама ${day.stats.dropped.ads})${day.stats.partial ? " — НЕПОЛНЫЙ СБОР" : ""}\n${top.join("\n")}`);
};
const all = [...memory.posts, ...paid.posts];
const make = (options) => {
  const day = buildEdition({ posts: options.posts || all, views: open.views, publisherOf: sources.publisherOf, site, rules, hidden, now, ...options });
  day.stats = { ...baseStats, ...day.stats, byPlatform: count(day), partial };
  return day;
};

if (memory.returned) console.log(`Из памяти возвращено ${memory.returned}: из лент YouTube и сайтов они уже вытеснены`);
console.log(`Прочитано ${open.posts.length + paid.posts.length} постов из ${report.length - failed.length} источников за ${baseStats.seconds} с (${baseStats.requests} запросов без ключей${paid.stats ? `, платные ≈$${baseStats.estCostUsd.toFixed(2)}` : ""})`);
if (!all.length) { console.error("Ни одного поста: проверь сеть и список источников. Прежние данные не тронуты."); process.exit(2); }

let saved = 0;
let top = remembered.top;
for (const w of windows) {
  const day = make({ date: w.date, window: w, keepIds: new Set((pages[w.date] || []).map((p) => p.split("/")[1])) });
  if (!day.stories.length) { console.warn(`${w.date}: сюжетов нет — день не сохранён`); continue; }
  show(day, w.date);
  const known = readJson(join(cfg.dataDir, "days", `${w.date}.json`), null);
  if (isFuller(known, day) && !flag("replace")) { console.log(`${w.date}: сохранённый выпуск полнее (${known.stats.candidates} постов против ${day.stats.candidates}) — оставляем его. Заменить всё равно: --replace`); saved++; continue; }
  if (!dry) { saveDay(cfg.dataDir, day); saved++; }
}
if (withLive) {
  const day = make({ date: today, window: liveWindow, live: true, posts: [...all, ...carryOver(liveWindow)] });
  if (day.stories.length) {
    show(day, "Сейчас");
    const view = resolveDay(day, hidden, { page: site.topN, cap: site.maxPerAuthor });
    const first = view.stories.slice(0, site.topN);
    const noted = noteTop(remembered.top, first, now);
    top = noted.top;
    for (const story of day.stories) if (noted.fresh.has(story.id)) story.isNew = true;
    if (!dry) {
      saveLive(cfg.dataDir, day);
      saved++;
      const shown = [...first, ...[...risingStories(view), ...heatDrivers(view)].map((x) => x.story)];
      const entries = shown.flatMap((s) => site.languages.map((lang) => { const id = s.leads[lang] || s.leads.any; return [todayIn(site.timeZone, new Date(day.posts[id].createdAt)), `${lang}/${id}`]; }));
      for (const o of resonance(view).slice(0, 12)) for (const lang of site.languages) { const p = o.posts.find((x) => x.lang === lang) || o.post; entries.push([todayIn(site.timeZone, new Date(p.createdAt)), `${lang}/${p.id}`]); }
      rememberPages(cfg.dataDir, entries, addDays(today, -site.entryPageDays));
    }
  }
}
if (!dry) { saveProfiles(cfg.dataDir, profiles); saveRecent(cfg.dataDir, { ...memory.memory, runs, top }, now); }
// Итоги голосований в канале проекта. Не прочитались — остаются прежние.
if (!dry && channelOf(cfg)) {
  try {
    const fresh = await readChannel(cfg);
    if (fresh.length) savePolls(cfg.dataDir, mergePolls(loadPolls(cfg.dataDir), fresh).filter((p) => !hidden.polls.has(p.url)));
    console.log(`Голосования: ${fresh.length}${fresh[0] ? `, в последнем голосов ${fresh[0].votes}` : ""}`);
  } catch (error) { console.warn(`Голосования не прочитаны: ${error.message}`); }
}
// Раз в сутки стираем скрытое из сохранённых дней: репозиторий открыт, и «убрано с сайта» должно значить «убрано».
// До утра решение ещё можно отменить без потерь.
if (!dry && !liveOnly) {
  const days = loadDays(cfg.dataDir);
  const gone = hiddenPolls(loadPolls(cfg.dataDir), days, hidden);
  if (gone.length) {
    const list = readHidden(cfg.dataDir);
    saveHidden(cfg.dataDir, { ...list, polls: [...list.polls, ...gone.map((p) => p.url)] }); // адрес останется, когда самих слов уже не будет
    savePolls(cfg.dataDir, loadPolls(cfg.dataDir).filter((p) => !gone.some((g) => g.url === p.url)));
  }
  for (const day of days) if (wipeHidden(day, hidden)) { saveDay(cfg.dataDir, day); console.log(`${day.date}: тексты скрытых постов стёрты`); }
}
// Картинки последних дней архива: Telegram меняет их адреса каждые сутки.
if (!dry) {
  const shown = loadPages(cfg.dataDir);
  const wanted = new Map();
  for (const saved of loadDays(cfg.dataDir).filter((d) => d.date >= addDays(today, -MEDIA_DAYS))) {
    const day = resolveDay(saved, hidden, { page: site.topN, cap: site.maxPerAuthor });
    const ids = [...day.stories.slice(0, site.topN + 5).flatMap((s) => site.languages.map((lang) => leadOf(day, s, lang).id)), ...(shown[day.date] || []).map((p) => p.split("/")[1])];
    for (const id of ids) { const p = day.posts[id]; if (p?.platform === "telegram" && p.media.length) wanted.set(id, p); }
  }
  const telegram = createTelegramWebClient({ ...settings, userAgent: sources.providers.userAgent || undefined });
  const result = await refreshMedia({ posts: [...wanted.values()], known: loadMedia(cfg.dataDir), telegram, log: (m) => console.warn(m) });
  saveMedia(cfg.dataDir, result.known);
  console.log(`Картинки архива: проверено ${result.checked}, обновлено ${result.renewed}, удалённых постов ${result.gone} (${telegram.stats.calls} запросов)`);
}
if (failed.length) console.warn(`Не ответили (${failed.length}): ${failed.slice(0, 12).map((f) => `${f.key} — ${f.error}`).join("; ")}${failed.length > 12 ? "…" : ""}`);
// Открытые соединения держали бы процесс ещё несколько секунд.
process.exit(!dry && !saved ? 2 : 0);
