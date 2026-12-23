// «Резонанс»: страница мнений, карточка мнения и её место на главной.
// Читатель сначала отвечает сам, потом видит, как отозвались читатели каналов. Ответ хранится только в его браузере.
import { html, raw, esc } from "../lib/html.mjs";
import { formatNumber } from "../lib/numbers.mjs";
import { resonance } from "../resonance.mjs";
import { sameQuote } from "../polls.mjs";
import { cyrillic, latin } from "../text.mjs";
import { avatar, extLink, icon, nameOf, openLabel, translateLink, when } from "../ui/story.mjs";
import { botInvite } from "./components.mjs";
import { paths } from "./context.mjs";
import { heatPanel } from "./heat.mjs";

const HY = /[\u0531-\u0587]/;
const QUOTES = { hy: ["«", "»"], ru: ["«", "»"], en: ["“", "”"] };
// Самые частые должности — на языке читателя; остальные показываем, только если читатель знает этот алфавит.
const ROLES = [
  [/^(?:ՀՀ )?վարչապետ$/iu, "Премьер-министр", "Prime Minister"], [/^փաստաբան$/iu, "Адвокат", "Lawyer"], [/^քաղաքագետ$/iu, "Политолог", "Political scientist"],
  [/^տնտեսագետ$/iu, "Экономист", "Economist"], [/^լրագրող$/iu, "Журналист", "Journalist"], [/^վերլուծաբան$/iu, "Аналитик", "Analyst"], [/^ԱԺ (?:.{0,40}խմբակցության )?պատգամավոր$/iu, "Депутат", "Member of parliament"],
  [/^ԱԺ փոխնախագահ$/iu, "Вице-спикер парламента", "Deputy speaker of parliament"], [/^ԱԺ նախագահ$/iu, "Спикер парламента", "Speaker of parliament"], [/^Երևանի քաղաքապետ$/iu, "Мэр Еревана", "Mayor of Yerevan"], [/^ռազմական փորձագետ$/iu, "Военный эксперт", "Military expert"],
  [/^адвокат$/iu, "Адвокат", "Lawyer"], [/^политолог$/iu, "Политолог", "Political scientist"],
];

/** Имя говорящего буквами, понятными читателю; если кто-то уже написал его на этом языке — берём готовое. */
export function speaker(o, lang) {
  const own = o.posts.find((p) => p.lang === lang)?.opinion.who;
  const who = own || o.post.opinion.who;
  if (lang === "hy" || !HY.test(who) && lang === "ru") return who;
  return lang === "en" ? latin(who) : cyrillic(who);
}
function roleFor(o, lang) {
  const role = o.posts.map((p) => p.opinion.role).find(Boolean);
  if (!role) return "";
  const known = ROLES.find(([re]) => re.test(role));
  if (known && lang !== "hy") return known[lang === "en" ? 2 : 1];
  return (HY.test(role) ? "hy" : /[а-яё]/i.test(role) ? "ru" : "en") === lang ? role : "";
}
/** Та же фраза на языке читателя, если её кто-то так и опубликовал. */
export const versionOf = (o, lang) => o.posts.find((p) => p.lang === lang) || o.post;
export const said = (post, lang) => { const [a, b] = QUOTES[lang]; const q = post.opinion.quote; return /^[«“"]/.test(q) ? q : `${a}${q}${b}`; };
const langAttr = (p) => raw(` lang="${esc(p.lang)}"`);

/** Имя на языке читателя, если известно только написание из опроса. */
const spell = (who, lang) => (lang === "hy" || !HY.test(who) ? who : lang === "en" ? latin(who) : cyrillic(who));
const share = (ctx, n) => `${formatNumber(n, ctx.lang)}%`;
const FRESH = 40 * 36e5;
/** Голосование, которое ещё идёт: вышло не больше полутора суток назад. */
const currentPoll = (ctx) => { const p = ctx.polls?.[0]; return p && Date.now() - Date.parse(p.at) < FRESH ? p : null; };

/** Опрос дня: чьи слова, как голосуют, кнопка в Telegram и прошлые итоги. */
export function pollSection(ctx) {
  const all = ctx.polls || [];
  if (!all.length) return "";
  const now = currentPoll(ctx);
  const past = all.filter((p) => p !== now && p.votes).slice(0, 7);
  const L = ctx.lang;
  const quote = (p) => { const [a, b] = QUOTES[p.lang]; return `${a}${p.quote}${b}`; };
  return html`<section class="poll" id="poll" aria-labelledby="poll-title"><h2 id="poll-title">${ctx.t(now ? "pollTitle" : "pollPast")}</h2>
  ${now ? html`<div class="poll-now"><p class="op-who"><b>${spell(now.who, L)}</b></p><p class="op-quote"${langAttr(now)}>${quote(now)}</p>
    ${now.votes ? html`<ul class="poll-bars">${[["yes", "pollYes"], ["no", "pollNo"], ["unsure", "pollUnsure"]].map(([key, label]) => html`<li class="${key}"><span>${ctx.t(label)}</span><b>${share(ctx, now[key])}</b><span class="poll-meter" aria-hidden="true"><i style="--w:${now[key]}%"></i></span></li>`)}</ul>` : ""}
    <p class="hint">${now.votes ? ctx.t("pollVotes", { n: formatNumber(now.votes, L) }) : ctx.t("pollStart")}</p>
    <a class="btn strong" ${extLink(now.url)}>${icon("telegram")}${ctx.t("pollVote")}</a></div>` : ""}
  ${past.length ? html`${now ? html`<h3>${ctx.t("pollPast")}</h3>` : ""}<ol class="poll-past">${past.map((p) => html`<li><a ${extLink(p.url)}><b>${spell(p.who, L)}</b> <span${langAttr(p)}>${quote(p)}</span></a><small>${ctx.t("pollYes")} ${share(ctx, p.yes)} · ${ctx.t("pollNo")} ${share(ctx, p.no)} · ${ctx.t("pollVotes", { n: formatNumber(p.votes, L) })}</small></li>`)}</ol>` : ""}
  <p class="hint">${ctx.t("pollNote")}</p></section>`;
}
/** Строка на главной: сегодня голосуем. */
const pollLine = (ctx) => { const p = currentPoll(ctx); return p ? html`<p class="poll-line"><a href="${ctx.href(paths.resonance(ctx.lang))}#poll">${icon("telegram")}<b>${ctx.t("pollTitle")}:</b> ${spell(p.who, ctx.lang)}${p.votes ? `, ${ctx.t("pollYes").toLocaleLowerCase(ctx.lang)} ${share(ctx, p.yes)}, ${ctx.t("pollNo").toLocaleLowerCase(ctx.lang)} ${share(ctx, p.no)}` : ""}${icon("right")}</a></p>` : ""; };

function bars(ctx, opinion) {
  // Если об этих словах голосовали в канале проекта, результат встаёт первым.
  const voted = (ctx.polls || []).find((p) => p.votes >= 10 && p.yes + p.no > 0 && opinion.posts.some((x) => sameQuote(x.opinion.quote, p.quote)));
  const own = voted ? [{ author: { name: ctx.t("pollReaders"), url: voted.url }, yes: voted.votes, no: 0, share: voted.no / (voted.yes + voted.no) }] : [];
  const o = { audiences: [...own, ...opinion.audiences] };
  const n = (share) => `${formatNumber(share * 100, ctx.lang)}%`;
  if (!o.audiences.length) return html`<p class="op-few">${ctx.t("resFew")}</p>`;
  return html`<ul class="op-bars">${o.audiences.slice(0, 4).map((a) => html`<li><span class="op-aud">${avatar(a.author, 20, ctx.lang)}<b>${nameOf(a.author, ctx.lang)}</b><small>${formatNumber(a.yes + a.no, ctx.lang)}</small></span><span class="op-bar" role="img" aria-label="${ctx.t("resFor")} ${n(1 - a.share)}, ${ctx.t("resAgainst")} ${n(a.share)}"><i style="--w:${((1 - a.share) * 100).toFixed(1)}%"></i></span><span class="op-nums" aria-hidden="true"><span>${n(1 - a.share)}</span><span>${n(a.share)}</span></span></li>`)}</ul>`;
}

/** Ответ читателя и что под ним открывается. */
function stance(ctx, o, post) {
  const L = ctx.lang;
  const enough = o.audiences.length > 0;
  const total = o.audiences.reduce((s, a) => ({ yes: s.yes + a.yes, no: s.no + a.no }), { yes: 0, no: 0 });
  const who = speaker(o, L);
  const url = ctx.hasPage(post.id) ? ctx.abs(paths.entry(L, ctx.dateOf(post), post.id)) : `${ctx.abs(paths.resonance(L))}#op-${post.id}`;
  const line = said(post, post.lang);
  return html`<div class="op-stance" data-stance-of="${post.id}"${enough ? raw(` data-yes="${total.yes}" data-no="${total.no}"`) : ""}>
    <div class="op-buttons js-only" role="group" aria-label="${ctx.t("resAsk")}"><button type="button" class="btn" data-side="for" aria-pressed="false">${ctx.t("resFor")}</button><button type="button" class="btn" data-side="against" aria-pressed="false">${ctx.t("resAgainst")}</button><button type="button" class="link" data-side="show">${ctx.t("resShow")}</button></div>
    <div class="op-result"><p class="op-you" data-you role="status"></p>${bars(ctx, o)}
    <button type="button" class="btn op-share" data-share data-url="${url}" data-text="${line} — ${who}" data-for="${ctx.t("resShareFor", { quote: line, who })}" data-against="${ctx.t("resShareAgainst", { quote: line, who })}"${ctx.hasPage(post.id) ? raw(` data-image="${esc(ctx.ui.cardImage(post) || "")}"`) : ""}>${icon("share")}<span>${ctx.t("share")}</span></button></div>
  </div>`;
}

export function opinionCard(ctx, o, { featured = false, reference = null, heading = "h3" } = {}) {
  const L = ctx.lang;
  const ui = ctx.ui;
  const post = versionOf(o, L);
  const role = roleFor(o, L);
  const source = nameOf(post.author, L);
  const page = ctx.hasPage(post.id) ? ctx.href(paths.entry(L, ctx.dateOf(post), post.id)) : "";
  const tag = o.kind === "said" || !featured ? "" : html`<span class="op-tag ${o.kind}">${ctx.t(o.kind === "against" ? "resKindAgainst" : "resKindSplit")}</span>`;
  return html`<article class="opinion${featured ? " featured" : ""}" id="op-${post.id}">
  <header class="op-who"><b>${speaker(o, L)}</b>${role ? html`<span>${role}</span>` : ""}${tag}</header>
  <${raw(heading)} class="op-quote"${langAttr(post)}>${page ? html`<a href="${page}">${said(post, post.lang)}</a>` : said(post, post.lang)}</${raw(heading)}>
  ${translateLink(ui, post)}
  ${stance(ctx, o, post)}
  ${o.answers.length ? html`<details class="op-also"><summary>${ctx.t("resAlso", { count: formatNumber(o.answers.length, L) })}${icon("down")}</summary><ul>${o.answers.slice(0, 5).map((a) => { const p = versionOf(a, L); return html`<li><a ${extLink(p.url)}><b>${speaker(a, L)}</b> <span${langAttr(p)}>${said(p, p.lang)}</span></a></li>`; })}</ul></details>` : ""}
  <footer class="op-foot"><a ${extLink(post.url)} title="${openLabel(ui, post)}">${icon(post.platform)}${post.opinion.on === "facebook" ? ctx.t("resOnFacebook", { name: source }) : source}, <time datetime="${post.createdAt}">${when(ui, post.createdAt, reference)}</time></a></footer>
</article>`;
}

/** Тексты для скрипта: что сказать читателю после ответа. */
export const stanceTexts = (ctx) => JSON.stringify(Object.fromEntries(["resMostly", "resRarely", "resAlone", "resTally"].map((k) => [k, ctx.t(k)])));

/** Самое спорное мнение выпуска — на главной и на странице дня. */
export function featuredOpinion(ctx, day) {
  const list = resonance(day);
  const top = list.find((o) => o.kind !== "said") || list[0];
  if (!top) return "";
  return html`<section class="res-top" data-res data-texts="${stanceTexts(ctx)}" aria-labelledby="res-top-title"><div class="res-top-head"><h2 id="res-top-title">${ctx.t("resFeatured")}</h2>${day.live ? html`<a class="more-link" href="${ctx.href(paths.resonance(ctx.lang))}">${ctx.t("resMore", { count: formatNumber(list.length, ctx.lang) })}${icon("right")}</a>` : ""}</div>${opinionCard(ctx, top, { featured: true, reference: day.date })}${day.live ? pollLine(ctx) : ""}</section>`;
}

export function resonancePage(ctx, { day, days, rules }) {
  const L = ctx.lang;
  ctx.ui.reference = day.date;
  const list = resonance(day);
  const own = (o) => (versionOf(o, L).lang === L ? 1 : 0);
  const part = (kind) => { const l = list.filter((o) => o.kind === kind); return kind === "said" ? [...l].sort((a, b) => own(b) - own(a)) : l; };
  const sections = [["against", "resKindAgainst", "resHintAgainst"], ["split", "resKindSplit", "resHintSplit"], ["said", "resKindSaid", "resHintSaid"]].map(([kind, title, hint]) => ({ kind, title, hint, items: part(kind) })).filter((s) => s.items.length);
  return {
    title: `${ctx.t("resTitle")} · ${ctx.brand}`, ogTitle: ctx.t("resLead"), description: ctx.t("resIntro"), active: "resonance",
    body: () => html`<div class="page res-page" data-res data-texts="${stanceTexts(ctx)}"><header class="page-head"><h1>${ctx.t("resTitle")}</h1><p>${ctx.t("resIntro")}</p></header>
  ${heatPanel(ctx, day, days)}
  ${pollSection(ctx)}
  <p class="res-tally" data-tally hidden></p>
  ${sections.length ? sections.map((s) => html`<section aria-labelledby="res-${s.kind}"><h2 id="res-${s.kind}">${ctx.t(s.title)} <small>${s.items.length}</small></h2><p class="hint">${ctx.t(s.hint)}</p><div class="opinions">${s.items.map((o) => opinionCard(ctx, o, { reference: day.date }))}</div></section>`) : html`<p>${ctx.t("resEmpty")}</p>`}
  ${botInvite(ctx, "o", "resSuggestTitle", "resSuggestText", "resSuggestButton")}
  <section class="res-rules"><h2>${ctx.t("resRulesTitle")}</h2><ul class="rules">${rules.map((r) => html`<li>${r}</li>`)}</ul></section>
</div>`,
  };
}

/** Блок «за или против» на странице сюжета, если его представляет чьё-то высказывание. */
export const storyStance = (ctx, o, post) => html`<section class="res-story" data-res data-texts="${stanceTexts(ctx)}"><h2>${ctx.t("resAsk")}</h2>${stance(ctx, o, post)}</section>`;
