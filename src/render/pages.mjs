// Страницы сайта. Каждая функция возвращает { title, description, body(ctx), active, ogImage, jsonLd }.
import { html, raw, esc } from "../lib/html.mjs";
import { ABOUT, FEED_TEXT, GROUP_TEXT, LANG_NAMES, PRIVACY, SOURCE_RULES, cardTexts } from "../i18n.mjs";
import { EMPTY, PLATFORMS, TOPIC_IDS } from "../feed.mjs";
import { formatCompact, formatDecimal, formatNumber } from "../lib/numbers.mjs";
import { formatDay, formatMonth, formatTime, formatWeekday, titleDay } from "../lib/dates.mjs";
import { dailyAuthors, firstVoices, leadOf } from "../data.mjs";
import { adsenseAllowed } from "../monetization.mjs";
import { echoShare } from "../scoring.mjs";
import { GROUPS } from "../sources.mjs";
import { latin, oneLine, splitHeadline } from "../text.mjs";
import {
  PLATFORM_NAME, audiences, avatar, echoLine, echoRow, extLink, icon, media, nameOf, openLabel, pictureOf, platformLink, postsCount, risingStories, signals, sourceLine, sourcesCount, splitLine, storyCard, translateLink, voicesOf, when,
} from "../ui/story.mjs";
import { selectStories } from "../ui/view.mjs";
import { adSlot, botInvite, botLink, extras, sponsorLine, withBot } from "./components.mjs";
import { paths } from "./context.mjs";
import { heatStrip } from "./heat.mjs";
import { featuredOpinion, storyStance } from "./resonance.mjs";

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// ── лента: «сейчас» и итоги дня ─────────────────────────────────────────────
function topicRail(ctx, day) {
  const text = FEED_TEXT[ctx.lang];
  const count = (id) => day.stories.filter((s) => s.topics.includes(id)).length;
  return html`<aside class="rail" data-feed-controls hidden><div class="topics" role="group" aria-label="${text.topics}">
    <button type="button" data-topic="" aria-pressed="true">${icon("all")}<span>${text.all}</span></button>
    ${TOPIC_IDS.map((id) => [id, count(id)]).filter(([, n]) => n).map(([id, n]) => html`<button type="button" data-topic="${id}" aria-pressed="false">${icon(id)}<span>${text[id]}</span><small>${n}</small></button>`)}
  </div></aside>`;
}

function toolbar(ctx, day) {
  const text = FEED_TEXT[ctx.lang];
  const present = PLATFORMS.filter((id) => Object.values(day.posts).some((p) => p.platform === id));
  return html`<div class="feed-tools" id="feed-tools" data-feed-tools>
    <label class="field search">${icon("search")}<span class="vh">${text.search}</span><input type="search" data-feed-query placeholder="${text.searchHint}" maxlength="200" autocomplete="off" enterkeyhint="search"></label>
    ${present.length > 1 ? html`<div class="platforms" role="group" aria-label="${text.platforms}">${present.map((id) => { const name = id === "web" ? text.web : PLATFORM_NAME[id]; return html`<button type="button" data-platform="${id}" aria-pressed="false" aria-label="${name}" title="${name}">${icon(id)}</button>`; })}</div>` : ""}
    <label class="field select"><span class="vh">${text.postLanguage}</span><select data-feed-language aria-label="${text.postLanguage}"><option value="">${text.allLanguages}</option><option value="hy">Հայերեն</option><option value="ru">Русский</option><option value="en">English</option></select>${icon("down")}</label>
    <label class="field select"><span class="vh">${text.sort}</span><select data-feed-sort aria-label="${text.sort}"><option value="popular">${text.popular}</option><option value="latest">${text.latest}</option></select>${icon("down")}</label>
  </div>`;
}

/** Имя дня на языке читателя; для английской страницы армянское или русское имя пишем латиницей. */
export const focusLabel = (forms, lang) => forms[lang] || (lang === "en" ? latin(forms.hy || forms.ru) : forms.ru || forms.hy || forms.en);

function focusBar(ctx, day) {
  const inUse = new Set(day.stories.flatMap((s) => s.names || []));
  const list = (day.focus || []).filter((f) => inUse.has(f.key)).slice(0, 10);
  if (list.length < 3) return "";
  return html`<section class="focus" data-feed-focus hidden aria-labelledby="focus-title"><h2 id="focus-title">${ctx.t(day.live ? "focusLive" : "focusDay")}</h2>
    <div class="focus-names">${list.map((f) => html`<button type="button" data-name="${f.key}" aria-pressed="false" title="${sourcesCount(ctx.lang, f.voices)}">${focusLabel(f.forms, ctx.lang)}</button>`)}</div></section>`;
}

function sidebar(ctx, day) {
  const authors = dailyAuthors(day);
  const firsts = firstVoices(day);
  const row = (e, value) => html`<li><a ${extLink(e.author.url)}>${avatar(e.author, 28, ctx.lang)}<span class="who"><b>${nameOf(e.author, ctx.lang)}</b><small>${e.author.platform === "web" ? "" : "@"}${e.author.handle}</small></span><span class="num">${value}</span></a></li>`;
  return html`<aside class="side" data-side>
    ${authors.length ? html`<section aria-labelledby="authors-title"><h2 id="authors-title">${ctx.t("topAuthors")}</h2><p class="hint">${ctx.t("authorsHint")}</p><ol class="ranked">${authors.map((e) => row(e, formatCompact(e.response, ctx.lang)))}</ol></section>` : ""}
    ${firsts.length ? html`<section aria-labelledby="firsts-title"><h2 id="firsts-title">${ctx.t("firstTitle")}</h2><p class="hint">${ctx.t("firstHint")}</p><ol class="ranked">${firsts.map((e) => row(e, formatNumber(e.first, ctx.lang)))}</ol></section>` : ""}
  </aside>`;
}

/** Что подхватывают прямо сейчас. По отклику эти события поднялись бы в ленте только через несколько часов. */
function risingBox(ctx, day) {
  const list = day.live ? risingStories(day) : [];
  if (!list.length) return "";
  const L = ctx.lang;
  return html`<section class="rising" aria-labelledby="rising-title"><div class="res-top-head"><h2 id="rising-title">${ctx.t("risingTitle")}</h2><p class="hint">${ctx.t("markUpHint")}</p></div>
    <ol>${list.map(({ story, gain }) => {
      const p = leadOf(day, story, L);
      const page = ctx.ui.pageHref(p);
      return html`<li><a ${page ? raw(`href="${esc(page)}"`) : extLink(p.url)}><b><span class="vh">${ctx.t("markUp", { count: sourcesCount(L, gain) })}</span><span aria-hidden="true">+${formatNumber(gain, L)}</span></b><span${p.lang && p.lang !== "und" ? raw(` lang="${esc(p.lang)}"`) : ""}>${oneLine(p.text, 110)}</span></a></li>`;
    })}</ol></section>`;
}

export function dayPage(ctx, { day, prev, next, isHome, days = [] }) {
  const L = ctx.lang;
  const site = ctx.cfg.site;
  const text = FEED_TEXT[L];
  ctx.adsenseAllowed = adsenseAllowed(ctx.cfg, Object.values(day.posts), L);
  ctx.ui.reference = day.date;
  const selected = selectStories(day, EMPTY, L, { page: site.topN, cap: site.maxPerAuthor });
  const first = selected.slice(0, site.topN);
  const dateText = titleDay(day.date, L);
  const updated = ctx.t("updated", { time: formatTime(day.generatedAt, L, ctx.cfg.site.timeZone) });
  const answered = day.stats?.sources?.ok;
  const sub = day.live
    ? html`${ctx.t("live")} · <span data-updated="${day.generatedAt}" title="${updated}">${updated}</span>`
    : [ctx.t("dayTitle"), day.stats?.candidates ? postsCount(L, day.stats.candidates) : "", answered ? sourcesCount(L, answered) : ""].filter(Boolean).join(" · ");
  const shareUrl = ctx.abs(day.live ? paths.home(L) : paths.day(L, day.date));
  const shareText = day.live ? ctx.t("shareLive") : ctx.t("shareDay", { date: formatDay(day.date, L) });
  const adAfter = new Set(site.monetization.feedAdAfter || []);
  const own = first.filter(({ lead }) => lead.lang === L).length;
  const headlines = first.slice(0, 3).map(({ lead }) => oneLine(lead.text, 90));
  const options = { texts: { ...text, ...cardTexts(L) }, sprite: ctx.ui.sprite, lang: L, tz: site.timeZone, date: day.date, page: site.topN, cap: site.maxPerAuthor, adAfter: [...adAfter], entry: ctx.href(`/${L}/p/`), entryAbs: ctx.abs(`/${L}/p/`), card: ctx.href(`/og/${L}/p/`), dayCard: ctx.href(ctx.cardOfDay(L, day)) };
  return {
    title: isHome ? `${ctx.t("tagline")} · ${ctx.brand}` : `${dateText}: ${ctx.t("dayTitle")} · ${ctx.brand}`,
    ogTitle: `${shareText} · ${dateText}`,
    description: cut(`${headlines.join(" · ")}`, 300),
    active: day.live || isHome ? "today" : "archive",
    ogImage: ctx.cardOfDay(L, day),
    jsonLd: { "@context": "https://schema.org", "@type": "ItemList", name: shareText, itemListOrder: "https://schema.org/ItemListOrderDescending", numberOfItems: first.length,
      itemListElement: first.map(({ lead }, i) => ({ "@type": "ListItem", position: i + 1, name: oneLine(lead.text, 110), url: ctx.hasPage(lead.id) ? ctx.abs(paths.entry(L, ctx.dateOf(lead), lead.id)) : lead.url })) },
    body: () => html`<div class="feed-layout" data-feed data-total="${selected.length}" data-feed-url="${ctx.href(paths.data(day.live ? "live" : day.date))}?v=${encodeURIComponent(day.generatedAt)}" data-options="${JSON.stringify(options)}">
  ${topicRail(ctx, day)}
  <div class="feed">
    <header class="edition">
      <div class="edition-text"><h1><time datetime="${day.date}">${dateText}</time></h1><p>${sub}</p></div>
      <nav class="daynav" aria-label="${ctx.t("navArchive")}">
        ${prev ? html`<a class="round" href="${ctx.href(paths.day(L, prev))}" rel="prev" aria-label="${ctx.t("prevDay")}" title="${ctx.t("prevDay")}: ${formatDay(prev, L, { year: false })}">${icon("left")}</a>` : ""}
        <a class="round" href="${ctx.href(paths.archive(L))}" aria-label="${ctx.t("navArchive")}" title="${ctx.t("navArchive")}">${icon("calendar")}</a>
        ${day.live ? "" : html`<a class="round" href="${ctx.href(next ? paths.day(L, next) : paths.home(L))}" rel="next" aria-label="${ctx.t(next ? "nextDay" : "toLive")}" title="${ctx.t(next ? "nextDay" : "toLive")}">${icon("right")}</a>`}
      </nav>
      <button class="round tools-toggle" type="button" data-tools-toggle aria-expanded="false" aria-controls="feed-tools" aria-label="${text.filters}" title="${text.filters}">${icon("sliders")}</button>
      <button class="btn strong" type="button" data-share data-day data-url="${shareUrl}" data-text="${shareText}" data-image="${ctx.href(ctx.cardOfDay(L, day))}">${icon("share")}<span>${ctx.t("shareEdition")}</span></button>
    </header>
    ${sponsorLine(ctx)}
    ${heatStrip(ctx, day, days)}
    ${featuredOpinion(ctx, day)}
    ${risingBox(ctx, day)}
    ${focusBar(ctx, day)}
    ${toolbar(ctx, day)}
    <p class="feed-state" data-feed-state hidden><span data-feed-result role="status" aria-live="polite"></span><button type="button" class="link" data-feed-reset>${text.reset}</button></p>
    ${day.stats?.partial ? html`<p class="feed-note">${text.partial}</p>` : ""}
    ${own && own < first.length * 0.6 ? html`<p class="feed-note" data-feed-own hidden>${text.fewOwn.replace("{own}", own).replace("{total}", first.length)} <button type="button" class="link" data-only-own>${text.onlyOwn}</button></p>` : ""}
    ${day.live ? html`<p class="feed-note" data-feed-stale hidden>${text.stale}</p>` : ""}
    <p class="feed-error" data-feed-error hidden role="alert">${text.failed} <button type="button" class="link" data-feed-retry>${text.retry}</button></p>
    <ol class="stories" data-feed-list>${first.map(({ story, lead }, i) => html`${storyCard(ctx.ui, day, story, { rank: i + 1, lead, priority: i === 0 })}${adAfter.has(i + 1) ? adSlot(ctx) : ""}`)}</ol>
    <div class="feed-empty" data-feed-empty hidden><h2>${text.empty}</h2><p>${text.emptyHint}</p><button type="button" class="btn" data-feed-reset>${text.reset}</button></div>
    <button type="button" class="btn more" data-feed-more hidden>${text.more}</button>
    ${extras(ctx)}
  </div>
  ${sidebar(ctx, day)}
  ${day.live ? html`<div class="newer" data-feed-newer data-now-url="${ctx.href(paths.data("now"))}" role="status" hidden><span>${text.newer}</span><button type="button" class="link" data-feed-reload>${text.showNewer}</button></div>` : ""}
</div>`,
  };
}

// ── страница сюжета ─────────────────────────────────────────────────────────
export function storyPage(ctx, { day, story, lead, dayHref, opinion = null }) {
  const L = ctx.lang;
  const ui = ctx.ui;
  ctx.adsenseAllowed = adsenseAllowed(ctx.cfg, [lead], L);
  const voices = voicesOf(day, story);
  const first = voices[0];
  const date = ctx.dateOf(lead);
  const { title, body } = splitHeadline(lead.text);
  const heading = title || oneLine(body, 160);
  const names = (day.focus || []).filter((f) => story.names?.includes(f.key)).slice(0, 4);
  const photo = pictureOf(day, story, lead);
  const crowd = audiences(day, story, 15).slice(0, 8);
  const members = [...story.members].map((id) => day.posts[id]).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const langAttr = lead.lang && lead.lang !== "und" ? raw(` lang="${esc(lead.lang)}"`) : "";
  return {
    title: `${cut(oneLine(lead.text, 110), 110)} · ${ctx.brand}`,
    ogTitle: oneLine(lead.text, 140),
    description: cut(voices.length > 1 ? `${ctx.t("echoIntro", { count: sourcesCount(L, voices.length), name: nameOf(first.best.author, L), time: when(ui, first.at) })} ${oneLine(body, 160)}` : `${nameOf(lead.author, L)}. ${oneLine(body || lead.text, 200)}`, 300),
    article: true, active: "today", ogImage: ctx.cardOf(L, lead),
    body: () => html`<article class="page story-page">
  <header class="story-head">${sourceLine(ui, lead, { reference: null, size: 40 })}<span class="story-date">${formatDay(date, L)}</span>${platformLink(ui, lead)}</header>
  <h1${langAttr}>${heading}</h1>
  ${title && body ? html`<p class="story-body"${langAttr}>${body}</p>` : ""}
  ${translateLink(ui, lead)}
  ${media(ui, photo, { all: photo === lead, priority: true, credit: photo !== lead })}
  ${signals(ui, lead, { full: true })}
  ${opinion ? storyStance(ctx, opinion, lead) : ""}
  <div class="story-actions"><a class="btn strong" ${extLink(lead.url)}>${icon(lead.platform)}${lead.cut && lead.platform !== "web" ? ctx.t("readFull") : openLabel(ui, lead)}</a>${["telegram", "youtube"].includes(lead.platform) ? html`<button class="btn js-only" type="button" data-embed="${lead.url}">${icon(lead.platform === "youtube" ? "play" : "down")}<span>${ctx.t(lead.platform === "youtube" ? "embedVideo" : "embedPost")}</span></button>` : ""}<button class="btn" type="button" data-share data-url="${ui.shareUrl(lead)}" data-text="${oneLine(lead.text, 140)} — ${nameOf(lead.author, L)}" data-image="${ctx.href(ctx.cardOf(L, lead))}">${icon("share")}<span>${ctx.t("share")}</span></button></div>
  <section class="spread" aria-labelledby="spread-title"><h2 id="spread-title">${ctx.t("echoTitle")}</h2>
    ${voices.length > 1 ? html`<p>${ctx.t("echoIntro", { count: sourcesCount(L, voices.length), name: nameOf(first.best.author, L), time: when(ui, first.at, date) })}</p>
    <div class="spread-line">${echoLine(ui, day, voices, 640)}<span>${when(ui, voices[0].at, date)}</span><span>${when(ui, voices.at(-1).at, date)}</span></div>` : html`<p>${ctx.t("echoSingle")}</p>`}
  </section>
  ${crowd.length > 1 ? html`<section class="crowd" aria-labelledby="crowd-title"><h2 id="crowd-title">${ctx.t("audienceTitle")}</h2><p class="hint">${ctx.t("audienceHint")}</p>${splitLine(ui, day, story)}
    <ul>${crowd.map((a) => html`<li><span class="crowd-who">${avatar(a.author, 24, L)}<b>${nameOf(a.author, L)}</b><small>${formatNumber(a.total, L)}</small></span><span class="crowd-bar" aria-hidden="true">${a.top.slice(0, 4).map((r) => html`<i style="--w:${(r.share * 100).toFixed(1)}%"></i>`)}</span><span class="crowd-moods">${a.top.slice(0, 4).map((r) => html`<span class="mood"><span class="emoji">${r.emoji}</span>${formatNumber(r.share * 100, L)}%</span>`)}</span></li>`)}</ul></section>` : ""}
  ${members.length > 1 ? html`<section aria-labelledby="all-title"><h2 id="all-title">${ctx.t("allTitle")}</h2><ul class="echo-list">${members.map((p) => echoRow(ui, p, { first: p.id === first.best.id, reference: date }))}</ul></section>` : ""}
  <nav class="story-next">${names.map((f) => html`<a class="chip" href="${dayHref}?name=${encodeURIComponent(f.key)}">${focusLabel(f.forms, L)}</a>`)}<a class="more-link" href="${dayHref}">${ctx.t("wholeDay")}${icon("right")}</a><a class="more-link" href="${ctx.href(paths.about(L))}">${ctx.t("scoreLine", { n: story.rank, score: formatNumber(story.score, L) })}. ${ctx.t("howCounted")}${icon("right")}</a></nav>
  ${ctx.cfg.site.social.telegramBot ? html`<p class="story-report"><a ${extLink(botLink(ctx, "e", lead))}>${icon("telegram")}${ctx.t("reportError")}</a><a ${extLink(botLink(ctx, "r", lead))}>${ctx.t("reportRemove")}</a></p>` : ""}
</article>`,
  };
}

// ── архив ───────────────────────────────────────────────────────────────────
export function archivePage(ctx, { days }) {
  const L = ctx.lang;
  const months = new Map();
  for (const d of days) { const ym = d.date.slice(0, 7); if (!months.has(ym)) months.set(ym, []); months.get(ym).push(d); }
  return {
    title: `${ctx.t("archiveTitle")} · ${ctx.brand}`, description: ctx.t("archiveIntro"), active: "archive",
    body: () => html`<div class="page"><header class="page-head"><h1>${ctx.t("archiveTitle")}</h1><p>${ctx.t("archiveIntro")}</p></header>
  ${[...months].map(([ym, list]) => html`<section aria-labelledby="m-${ym}"><h2 id="m-${ym}">${formatMonth(ym, L)}</h2><ol class="days" reversed>${list.map((d) => html`<li><a class="day-link" href="${ctx.href(paths.day(L, d.date))}"><b>${Number(d.date.slice(8))}</b><span>${formatWeekday(d.date, L)}</span></a>
      <ol class="day-top">${d.stories.slice(0, 3).map((s) => { const p = leadOf(d, s, L); const page = ctx.ui.pageHref(p); return html`<li><a ${page ? raw(`href="${esc(page)}"`) : extLink(p.url)}${p.lang && p.lang !== "und" ? raw(` lang="${esc(p.lang)}"`) : ""}>${oneLine(p.text, 130)}</a> <small>${s.sources > 1 ? sourcesCount(L, s.sources) : nameOf(p.author, L)}</small></li>`; })}</ol></li>`)}</ol></section>`)}
</div>`,
  };
}

// ── голоса ──────────────────────────────────────────────────────────────────
export function voicesPage(ctx, { week, month }) {
  const L = ctx.lang;
  const table = (data) => (data.voices.length ? html`<div class="table-wrap"><table><thead><tr><th scope="col"><span class="vh">№</span></th><th scope="col"><span class="vh">${ctx.t("navSources")}</span></th><th scope="col"></th><th scope="col">${ctx.t("colDays")}</th><th scope="col">${ctx.t("colPosts")}</th><th scope="col">${ctx.t("colBest")}</th><th scope="col">${ctx.t("colFirst")}</th></tr></thead>
  <tbody>${data.voices.map((v, i) => html`<tr><td>${i + 1}</td><th scope="row"><a class="src" ${extLink(v.author.url)}>${avatar(v.author, 32, L)}<span class="src-name">${nameOf(v.author, L)}</span></a></th><td><span class="strip" role="img" aria-label="${ctx.t("daysOf", { n: v.days, m: data.dates.length })}">${v.presence.map((p) => html`<i${p ? raw(' class="on"') : ""}></i>`)}</span></td><td>${v.days}</td><td>${v.entries}</td><td>${v.bestRank}</td><td>${v.firsts}</td></tr>`)}</tbody></table></div>` : html`<p>${ctx.t("empty")}</p>`);
  return {
    title: `${ctx.t("voicesTitle")} · ${ctx.brand}`, description: ctx.t("voicesIntro"), active: "voices",
    body: () => html`<div class="page wide"><header class="page-head"><h1>${ctx.t("voicesTitle")}</h1><p>${ctx.t("voicesIntro")}</p>${month.known < 30 ? html`<p class="hint">${ctx.t("gathering", { n: month.known })}</p>` : ""}</header>
  <div data-tabs><div class="tabs" role="tablist" aria-label="${ctx.t("voicesTitle")}">${[["7", "period7", true], ["30", "period30", false]].map(([id, key, on]) => html`<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${String(on)}"${on ? "" : raw(' tabindex="-1"')}>${ctx.t(key)}</button>`)}</div>
  <section id="panel-7" role="tabpanel" aria-labelledby="tab-7">${table(week)}</section><section id="panel-30" role="tabpanel" aria-labelledby="tab-30">${table(month)}</section></div></div>`,
  };
}

// ── источники ───────────────────────────────────────────────────────────────
export function sourcesPage(ctx, { latest, profiles, connected }) {
  const L = ctx.lang;
  const S = ctx.cfg.sources;
  const failed = new Set((latest?.stats?.failures || []).map((f) => f.key));
  const accounts = new Map();
  for (const [key, p] of S.byAccount) { if (!accounts.has(p.id)) accounts.set(p.id, []); accounts.get(p.id).push(key); }
  const urlOf = (platform, handle, profile) => ({ web: `https://${handle}`, telegram: `https://t.me/${handle}`, youtube: profile?.handle ? `https://www.youtube.com/@${profile.handle}` : `https://www.youtube.com/channel/${handle}`, facebook: `https://www.facebook.com/${handle}`, x: `https://x.com/${handle}`, threads: `https://www.threads.net/@${handle}` })[platform];
  const section = (a) => { const code = a.platform === "web" && a.handle.match(/\/(hy|am|arm|ru|rus|en|eng)$/)?.[1]; return code ? LANG_NAMES[code.startsWith("ru") ? "ru" : code.startsWith("en") ? "en" : "hy"].short : ""; };
  const row = (p) => {
    const list = accounts.get(p.id).map((key) => {
      const [platform, account] = key.split(":");
      const original = platform === "web" ? account : [p[platform]].flat().find((h) => String(h).toLowerCase() === account);
      return { key, platform, handle: original, profile: profiles[key], on: connected.includes(platform) };
    }).sort((a, b) => b.on - a.on);
    const face = list.map((a) => a.profile).filter(Boolean).sort((a, b) => (b.followers || 0) - (a.followers || 0))[0];
    const today = latest?.totals?.[p.id]?.posts || 0;
    const active = list.some((a) => a.on);
    return html`<li class="source${active ? "" : " off"}">${avatar({ name: nameOf(p, L), avatar: face?.avatar }, 36)}
      <div class="source-text"><b>${p.site ? html`<a ${extLink(`https://${p.site}`)}>${nameOf(p, L)}</a>` : nameOf(p, L)}</b>${p.anonymous ? html`<span class="tag" title="${ctx.t("anonymousHint")}">${ctx.t("anonymous")}</span>` : ""}${p.site ? html`<span class="confirmed" title="${ctx.t("confirmedBy", { site: p.site })}">${icon("check")}<span class="vh">${ctx.t("confirmedBy", { site: p.site })}</span></span>` : ""}
      <small>${today ? html`<a href="${ctx.href(paths.home(L))}?source=${p.id}">${ctx.t("sourcesPosts", { count: postsCount(L, today) })}</a>` : active ? ctx.t("sourcesPosts", { count: postsCount(L, 0) }) : ctx.t("notConnected")}</small></div>
      <span class="source-links">${list.map((a) => html`<a class="${a.on ? "" : "off"}" ${extLink(urlOf(a.platform, a.handle, a.profile))} title="${a.platform === "web" ? a.handle : PLATFORM_NAME[a.platform]}${a.on ? "" : ` · ${ctx.t("notConnected")}`}${failed.has(a.key) ? ` · ${ctx.t("notAnswered")}` : ""}" aria-label="${nameOf(p, L)}: ${a.platform === "web" ? a.handle : PLATFORM_NAME[a.platform]}">${icon(a.platform)}${a.profile?.followers ? html`<small>${formatCompact(a.profile.followers, L)}</small>` : section(a) ? html`<small>${section(a)}</small>` : ""}</a>`)}</span></li>`;
  };
  return {
    title: `${ctx.t("sourcesTitle")} · ${ctx.brand}`, description: ctx.t("sourcesIntro"), active: "sources",
    body: () => html`<div class="page wide"><header class="page-head"><h1>${ctx.t("sourcesTitle")}</h1><p>${ctx.t("sourcesIntro")}</p>
    <ul class="rules">${SOURCE_RULES[L].map((r) => html`<li>${r}</li>`)}</ul>
    ${latest?.stats?.sources ? html`<p class="hint">${ctx.t("sourcesState", latest.stats.sources)}</p>` : ""}</header>
  ${GROUPS.map((g) => [g, S.publishers.filter((p) => p.group === g)]).filter(([, l]) => l.length).map(([g, list]) => html`<section aria-labelledby="g-${g}"><h2 id="g-${g}">${GROUP_TEXT[L][g]} <small>${list.length}</small></h2><ul class="sources">${[...list].sort((a, b) => (latest?.totals?.[b.id]?.posts || 0) - (latest?.totals?.[a.id]?.posts || 0)).map(row)}</ul></section>`)}
  ${botInvite(ctx, "s", "suggestTitle", "suggestText", "suggestButton")}</div>`,
  };
}

// ── о проекте ───────────────────────────────────────────────────────────────
export function aboutPage(ctx, { latest }) {
  const L = ctx.lang;
  const site = ctx.cfg.site;
  const A = ABOUT[L];
  const fill = (s, extra = {}) => Object.entries({ brand: ctx.brand, page: site.topN, cap: site.maxPerAuthor, focusCap: 3, ...extra }).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), s);
  let example = "";
  const story = latest?.stories[0];
  if (story) {
    const base = Math.max(...story.members.map((id) => latest.posts[id]).filter((p) => !p.forward).map((p) => p.base)) * 100;
    const n = (x) => formatDecimal(x, L, 0);
    example = html`<p class="example">${fill(A.example, { title: oneLine(leadOf(latest, story, L).text, 90), base: n(base), echo: n(echoShare(story.others) * 100), count: sourcesCount(L, story.others), score: n(story.score) })}</p>`;
  }
  return {
    title: `${ctx.t("aboutTitle")} · ${ctx.brand}`, description: cut(fill(A.lead), 300), active: "about",
    body: () => html`<article class="page prose"><h1>${ctx.t("aboutTitle")}</h1><p class="intro">${fill(A.lead)}</p>
  ${A.sections.map(([h, p], i) => html`<h2>${h}</h2><p>${withBot(ctx, fill(p))}</p>${i === 1 ? example : ""}`)}
  <p><a class="more-link" href="${ctx.href(paths.sources(L))}">${ctx.t("sourcesTitle")}${icon("right")}</a></p></article>`,
  };
}

export function privacyPage(ctx) {
  const P = PRIVACY[ctx.lang];
  const s = ctx.cfg.site;
  const list = [P.base, s.analytics.cloudflareToken ? P.analytics : null, s.monetization.adsense.enabled ? P.ads : null, P.embeds, s.social.telegramBot ? P.bot : null].filter(Boolean);
  return { title: `${ctx.t("privacyTitle")} · ${ctx.brand}`, description: P.base, active: "", body: () => html`<article class="page prose"><h1>${ctx.t("privacyTitle")}</h1>${list.map((p) => html`<p>${withBot(ctx, p)}</p>`)}</article>` };
}

/** 404: старые ссылки на посты ведут к их дню — см. app.js. */
export const notFoundPage = (ctx) => ({
  title: `${ctx.t("notFound")} · ${ctx.brand}`, description: ctx.t("notFoundText"), active: "",
  body: () => html`<div class="page not-found" data-not-found data-root="${ctx.cfg.siteUrl}/" data-opening="${ctx.t("opening")}"><h1>${ctx.t("notFound")}</h1><p>${ctx.t("notFoundText")}</p><a class="btn strong" href="${ctx.href(paths.home(ctx.lang))}">${ctx.t("backHome")}</a></div>`,
});
