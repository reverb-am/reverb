// Карточка сюжета и её части. Общий код: этим рисует и сборка (первая страница готовым HTML), и браузер.
import { html, raw, esc } from "../lib/html.mjs";
import { formatCompact, formatDecimal, formatNumber, plural } from "../lib/numbers.mjs";
import { addDays, formatShortDay, formatTime, ymdIn } from "../lib/dates.mjs";
import { MOOD, sameEmoji } from "../mood.mjs";
import { domainOf, oneLine, splitHeadline } from "../text.mjs";

export const PLATFORM_NAME = { telegram: "Telegram", youtube: "YouTube", web: "Web", facebook: "Facebook", x: "X", threads: "Threads" };
let sprite = "";
/** Адрес файла со значками; у каждой страницы он свой, потому что ссылки относительные. */
export const useSprite = (href) => { sprite = href; };
export const icon = (name, cls = "") => raw(`<svg class="i${cls ? ` ${cls}` : ""}" aria-hidden="true"><use href="${esc(sprite)}#i-${name}"/></svg>`);

export const extLink = (href, rel = "noopener") => {
  let safe = "#";
  try { const url = new URL(href); if (["https:", "http:"].includes(url.protocol)) safe = url.href; } catch { /* битый адрес */ }
  return raw(`href="${esc(safe)}" target="_blank" rel="${rel}"`);
};

/** Подпись ссылки на оригинал: «Открыть в Telegram», «Смотреть в YouTube», «Читать на сайте». */
export const openLabel = (ui, p, video = false) => (p.platform === "web" ? ui.t("openSite") : ui.t(video ? "videoOn" : "openOn", { platform: PLATFORM_NAME[p.platform] }));

/** Имя источника для читателя: «Հետք» по-армянски, «Hetq» — для тех, кто не знает алфавита. */
export const nameOf = (author, lang) => author[lang] || author.name;

const initial = (s) => (Array.from(String(s || "").replace(/^[^\p{L}\p{N}]+/u, ""))[0] || "·").toUpperCase();
export function avatar(author, size = 32, lang = "hy") {
  const letter = initial(nameOf(author, lang) || author.handle);
  if (!author.avatar) return html`<span class="ava" style="--s:${size}px" aria-hidden="true">${letter}</span>`;
  return html`<img class="ava" style="--s:${size}px" src="${String(author.avatar).replace("_normal.", "_200x200.")}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-initial="${letter}">`;
}

/** «38 источников» / «38 sources» / «38 աղբյուր». */
export function sourcesCount(lang, n) {
  if (lang === "ru") return `${formatNumber(n, lang)} ${plural("ru", n, { one: "источник", few: "источника", many: "источников", other: "источника" })}`;
  if (lang === "en") return `${formatNumber(n, lang)} ${n === 1 ? "source" : "sources"}`;
  return `${formatNumber(n, lang)} աղբյուր`;
}
export function postsCount(lang, n) {
  if (lang === "ru") return `${formatNumber(n, lang)} ${plural("ru", n, { one: "пост", few: "поста", many: "постов", other: "поста" })}`;
  if (lang === "en") return `${formatNumber(n, lang)} ${n === 1 ? "post" : "posts"}`;
  return `${formatNumber(n, lang)} գրառում`;
}

/** Время поста относительно дня, который открыт: «18:50», «вчера, 18:50», «19 дек., 18:50». */
export const when = (ui, iso, reference) => {
  const day = ymdIn(ui.tz, iso);
  const time = formatTime(iso, ui.lang, ui.tz);
  if (!reference || day === reference) return time;
  return `${day === addDays(reference, -1) ? ui.t("yesterday") : formatShortDay(day, ui.lang)}, ${time}`;
};

// ── эхо ─────────────────────────────────────────────────────────────────────
/** Один голос на издателя: его первый и его самый заметный пост в сюжете. */
export function voicesOf(day, story) {
  const byOrg = new Map();
  for (const id of story.members) {
    const p = day.posts[id];
    const key = p.author.org || p.author.key;
    const v = byOrg.get(key);
    if (!v) byOrg.set(key, { key, best: p, at: p.createdAt, posts: [p] });
    else { v.posts.push(p); if (p.createdAt < v.at) v.at = p.createdAt; }
  }
  return [...byOrg.values()].sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key));
}

// ── движение: что подхватывают сейчас ──
const RECENT = 2 * 36e5;
const NOTABLE = 3; // меньший прирост — обычное дело
/** Сколько новых источников написали о событии за последние два часа. Каналы без указанного автора не считаем: их легко завести. */
export function gainOf(day, story) {
  if (!day.live) return 0;
  const since = Date.parse(day.generatedAt) - RECENT;
  return voicesOf(day, story).filter((v) => !v.best.author.anonymous && Date.parse(v.at) >= since).length;
}
/**
 * Сюжеты, которые подхватывают быстрее всего. Отклик копится часами, поэтому до первых мест они ещё не дошли.
 * Первая тройка и так на виду; на одно имя — один сюжет.
 */
export function risingStories(day, limit = 3) {
  const names = new Set();
  return day.stories.slice(3).map((story) => ({ story, gain: gainOf(day, story) })).filter((r) => r.gain >= NOTABLE)
    .sort((a, b) => b.gain - a.gain || a.story.rank - b.story.rank)
    .filter(({ story }) => !story.focus || !names.has(story.focus) && names.add(story.focus)).slice(0, limit);
}
/** Пометки над заголовком. isNew ставит сборщик: сюжет недавно вошёл в начало ленты. */
function marks(ui, day, story) {
  const gain = gainOf(day, story);
  if (!story.isNew && gain < NOTABLE) return "";
  return html`<p class="marks">${story.isNew ? html`<span class="mark" title="${ui.t("markNewHint")}">${ui.t("markNew")}</span>` : ""}${gain >= NOTABLE ? html`<span class="mark up" title="${ui.t("markUpHint")}">${icon("trend")}${ui.t("markUp", { count: sourcesCount(ui.lang, gain) })}</span>` : ""}</p>`;
}

/** Линия эха: точка — момент, когда о событии сообщил очередной источник. Первая — отмечена. */
export function echoLine(ui, day, voices, width = 232) {
  if (voices.length < 2) return "";
  const times = voices.map((v) => Date.parse(v.at));
  const start = times[0];
  const span = Math.max(1, times.at(-1) - start);
  const x = (t) => Math.round((7 + ((t - start) / span) * (width - 14)) * 10) / 10;
  const dots = voices.slice(1).map((v, i) => `<circle cx="${x(times[i + 1])}" cy="9" r="3"${v.best.author.anonymous ? ' class="quiet"' : ""}/>`).join("");
  const label = ui.t("echoLabel", { count: sourcesCount(ui.lang, voices.length), from: when(ui, voices[0].at), to: when(ui, voices.at(-1).at, ymdIn(ui.tz, voices[0].at)), name: nameOf(voices[0].best.author, ui.lang) });
  return raw(`<svg class="echo-line" viewBox="0 0 ${width} 18" width="${width}" height="18" role="img" aria-label="${esc(label)}"><path d="M7 9H${width - 7}"/>${dots}<circle class="first-ring" cx="7" cy="9" r="6"/><circle class="first" cx="7" cy="9" r="3"/></svg>`);
}

// ── реакции ─────────────────────────────────────────────────────────────────
export function reactionTotals(posts) {
  const sum = new Map();
  for (const p of posts) for (const [emoji, n] of p.reactions || []) if (emoji) sum.set(sameEmoji(emoji), (sum.get(sameEmoji(emoji)) || 0) + n);
  const total = [...sum.values()].reduce((a, b) => a + b, 0);
  return { total, top: [...sum].sort((a, b) => b[1] - a[1]).map(([emoji, n]) => ({ emoji, n, share: total ? n / total : 0 })) };
}

/** Реакции под одной новостью у разных источников. Меньше порога — случайность, не аудитория. */
export function audiences(day, story, min = 25) {
  return voicesOf(day, story).map((v) => ({ author: v.best.author, ...reactionTotals(v.posts) })).filter((a) => a.total >= min).sort((a, b) => b.total - a.total);
}

export function verdict(audience) {
  for (const side of ["for", "against"]) {
    const own = audience.top.filter((r) => MOOD.get(r.emoji) === side);
    const share = own.reduce((sum, r) => sum + r.share, 0);
    if (share >= 0.6) return { side, share, emoji: own[0].emoji };
  }
  return null;
}
/** Одна аудитория одобряет новость, другая — нет. Обе должны быть заметными и определёнными. */
export function disagreement(day, story) {
  const list = audiences(day, story, 40).map((a) => ({ ...a, verdict: verdict(a) })).filter((a) => a.verdict);
  const one = list[0];
  const other = one && list.find((a) => a.verdict.side !== one.verdict.side);
  return other ? [one, other] : null;
}
const percent = (ui, share) => `${formatNumber(share * 100, ui.lang)}%`;

export function signals(ui, p, { full = false } = {}) {
  const L = ui.lang;
  const m = p.metrics;
  const { total, top } = reactionTotals([p]);
  const views = m.views != null ? html`<span class="sig" title="${ui.t("views")}">${icon("eye")}<span class="vh">${ui.t("views")}: </span>${formatCompact(m.views, L)}</span>` : "";
  const mood = total
    ? html`<span class="moods" title="${ui.t("reactions")}"><span class="vh">${ui.t("reactions")}: </span>${top.slice(0, full ? 8 : 4).map((r) => html`<span class="mood"><span class="emoji">${r.emoji}</span>${formatCompact(r.n, L)}</span>`)}</span>`
    : m.likes ? html`<span class="sig" title="${ui.t("likes")}">${icon("heart")}<span class="vh">${ui.t("likes")}: </span>${formatCompact(m.likes, L)}</span>` : "";
  const more = [["repost", "reposts", (m.reposts || 0) + (m.quotes || 0)], ["reply", "replies", m.replies]].map(([i, key, n]) => (n ? html`<span class="sig" title="${ui.t(key)}">${icon(i)}<span class="vh">${ui.t(key)}: </span>${formatCompact(n, L)}</span>` : ""));
  // Рывок показываем от двух раз: меньшие колебания для канала обычны.
  const lift = p.lift >= 2 ? html`<span class="sig lift" title="${ui.t("liftHint")}">${icon("trend")}${ui.t("lift", { n: formatDecimal(p.lift, L, p.lift < 10 ? 1 : 0) })}</span>` : "";
  const article = p.link ? html`<a class="sig article" ${extLink(p.link, "noopener nofollow")} title="${ui.t("article")}">${icon("link")}<span class="vh">${ui.t("article")}: </span>${domainOf(p.link)}</a>` : "";
  return html`<div class="signals">${mood}${more}${views}${lift}${article}</div>`;
}

/** Чья картинка у карточки: ведущего поста или, если она пропала, другого источника того же сюжета. */
export const pictureOf = (day, story, lead) => (lead.media?.length || !story.picture ? lead : day.posts[story.picture] || lead);

export function media(ui, p, { all = false, priority = false, credit = false } = {}) {
  const items = (p.media || []).filter((m) => /^https:\/\/|^\//.test(m.url || "")).slice(0, all ? 4 : 1);
  if (!items.length) return "";
  const rest = (p.media?.length || 0) - items.length;
  return html`<div class="media n${items.length}">${items.map((m, i) => {
    const video = m.type === "video" || m.type === "gif";
    const size = [m.width, m.height].map(Number).every((n) => Number.isInteger(n) && n > 0 && n <= 20000) ? raw(` width="${Number(m.width)}" height="${Number(m.height)}"`) : "";
    return html`<a class="shot" ${extLink(p.url)} aria-label="${openLabel(ui, p, video)}"><img src="${m.url}" alt="" loading="${priority && !i ? "eager" : "lazy"}"${priority && !i ? raw(' fetchpriority="high"') : ""} decoding="async" referrerpolicy="no-referrer"${size}>${video ? html`<span class="play">${icon("play")}</span>` : ""}${!i && rest > 0 ? html`<span class="shots">+${rest}</span>` : ""}${credit && !i ? html`<span class="credit">${ui.t("photoBy", { name: nameOf(p.author, ui.lang) })}</span>` : ""}</a>`;
  })}</div>`;
}

export function sourceLine(ui, p, { reference, size = 32 } = {}) {
  const a = p.author;
  return html`<a class="src" ${extLink(a.url || p.url)}>${avatar(a, size, ui.lang)}<span class="src-name">${nameOf(a, ui.lang)}</span></a>${a.anonymous ? html`<span class="tag" title="${ui.t("anonymousHint")}">${ui.t("anonymous")}</span>` : ""}<a class="src-time" ${extLink(p.url)}><time datetime="${p.createdAt}">${when(ui, p.createdAt, reference)}</time></a>`;
}

export const platformLink = (ui, p) => html`<a class="open" ${extLink(p.url)} aria-label="${openLabel(ui, p)}" title="${openLabel(ui, p)}">${icon(p.platform)}</a>`;

/** Пост не на языке читателя — предлагаем перевод. Сам текст в адрес подставляет скрипт в момент нажатия. */
export const translateLink = (ui, p) => (!["hy", "ru", "en"].includes(p.lang) || p.lang === ui.lang ? ""
  : html`<a class="translate" ${extLink(`https://translate.google.com/?sl=${p.lang}&tl=${ui.lang}&op=translate`)} data-translate title="${ui.t("translateHint")}">${icon("translate")}${ui.t("translate")}</a>`);

export function echoRow(ui, p, { first = false, reference } = {}) {
  const { top } = reactionTotals([p]);
  return html`<li class="echo-row"><a ${extLink(p.url)}>${avatar(p.author, 24, ui.lang)}<span class="echo-who">${nameOf(p.author, ui.lang)}</span><span class="echo-time">${icon(p.platform)}<time datetime="${p.createdAt}">${when(ui, p.createdAt, reference)}</time>${first ? html`<em>${ui.t("first")}</em>` : ""}</span><span class="echo-text"${p.lang && p.lang !== "und" ? raw(` lang="${esc(p.lang)}"`) : ""}>${oneLine(p.text, 150)}</span>${top.length ? html`<span class="echo-moods">${top.slice(0, 2).map((r) => html`<span class="mood"><span class="emoji">${r.emoji}</span>${formatCompact(r.n, ui.lang)}</span>`)}</span>` : ""}</a></li>`;
}

// Слова самих людей, партий и ведомств — первоисточник, а не новость, которую ещё никто не подтвердил.
const OWN_WORDS = new Set(["author", "politics", "gov"]);

/** Блок «эхо» карточки: линия, число источников и раскрывающийся список. Работает и без JavaScript. */
export function echo(ui, day, story, lead, { rows = 5, page = "" } = {}) {
  const voices = voicesOf(day, story);
  if (voices.length < 2) return day.live && !OWN_WORDS.has(lead.author.group) ? html`<p class="echo-one">${ui.t("oneSource")}</p>` : "";
  const leadKey = lead.author.org || lead.author.key;
  const others = voices.filter((v) => v.key !== leadKey).sort((a, b) => (b.key === voices[0].key) - (a.key === voices[0].key) || b.best.base - a.best.base);
  const reference = ymdIn(ui.tz, lead.createdAt);
  return html`<details class="echo"><summary><span class="echo-count">${sourcesCount(ui.lang, voices.length)}</span>${echoLine(ui, day, voices)}${icon("down", "echo-arrow")}</summary>
    <ul class="echo-list">${others.slice(0, rows).map((v) => echoRow(ui, v.best, { first: v.key === voices[0].key, reference }))}</ul>
    ${page ? html`<a class="more-link" href="${page}">${others.length > rows ? ui.t("allPosts", { count: postsCount(ui.lang, story.members.length) }) : ui.t("storyPage")}${icon("right")}</a>` : ""}
  </details>`;
}

export function splitLine(ui, day, story) {
  const pair = disagreement(day, story);
  if (!pair) return "";
  const side = (a) => html`<span class="side"><b>${nameOf(a.author, ui.lang)}</b> <span class="emoji">${a.verdict.emoji}</span> ${percent(ui, a.verdict.share)}</span>`;
  return html`<p class="split" title="${ui.t("splitHint")}">${icon("split")}<span>${ui.t("split")}</span>${side(pair[0])}${side(pair[1])}</p>`;
}

export function headline(p) {
  const { title, body } = splitHeadline(p.text);
  return title ? { title, body } : { title: "", body };
}

/** Карточка ленты. lead — какой пост представляет сюжет (зависит от языка и фильтров читателя). */
export function storyCard(ui, day, story, { rank, lead, priority = false }) {
  const { title, body } = headline(lead);
  const lang = lead.lang && lead.lang !== "und" ? raw(` lang="${esc(lead.lang)}"`) : "";
  const page = ui.pageHref(lead);
  const id = esc(lead.id);
  const photo = pictureOf(day, story, lead);
  return html`<li class="story${rank === 1 ? " lead" : ""}${photo.media?.length ? " has-media" : ""}" id="post-${raw(id)}"><article aria-labelledby="t-${raw(id)}">
  <span class="rank" aria-label="${ui.t("place", { n: rank })}">${rank}</span>
  <header class="story-head">${sourceLine(ui, lead, { reference: ui.reference })}${platformLink(ui, lead)}</header>
  ${marks(ui, day, story)}
  <div class="story-main"><div class="story-text"${lang}>
    <h2 class="story-title${title ? "" : " plain"}${title.length > 100 ? " long" : ""}" id="t-${raw(id)}"><a ${extLink(lead.url)}>${title || oneLine(body, 220)}</a></h2>
    ${title && body ? html`<p class="story-body">${body}</p>` : ""}${translateLink(ui, lead)}
  </div>${media(ui, photo, { priority, credit: photo !== lead })}</div>
  ${signals(ui, lead)}
  ${splitLine(ui, day, story)}
  <footer class="story-foot">${echo(ui, day, story, lead, { page })}<button class="share" type="button" data-share data-url="${ui.shareUrl(lead)}" data-text="${oneLine(lead.text, 140)} — ${nameOf(lead.author, ui.lang)}"${page ? raw(` data-image="${esc(ui.cardImage(lead) || "")}"`) : ""}>${icon("share")}<span>${ui.t("share")}</span></button></footer>
</article></li>`;
}
