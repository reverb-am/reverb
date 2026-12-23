// Каркас страниц: шапка, подвал, окно «поделиться», размер текста, рекламные места.
import { html, raw } from "../lib/html.mjs";
import { LANG_NAMES, t as tr } from "../i18n.mjs";
import { TEXT_SIZES } from "../reading.mjs";
import { botUrl, startParam } from "../links.mjs";
import { PLATFORM_NAME, extLink, icon } from "../ui/story.mjs";
import { paths } from "./context.mjs";

export function header(ctx, active) {
  const L = ctx.lang;
  const items = [["today", paths.home(L), "navToday"], ["resonance", paths.resonance(L), "navResonance"], ["archive", paths.archive(L), "navArchive"], ["sources", paths.sources(L), "navSources"], ["about", paths.about(L), "navAbout"]];
  return html`<header class="top"><div class="top-row">
  <a class="brand" href="${ctx.href(paths.home(L))}"><img src="${ctx.asset("reverb-mark.png")}" width="32" height="32" alt=""><span>${ctx.brand}</span></a>
  <nav class="nav" aria-label="${ctx.brand}">${items.map(([key, p, label]) => html`<a href="${ctx.href(p)}"${key === active ? raw(' aria-current="page"') : ""}>${ctx.t(label)}</a>`)}</nav>
  <div class="tools">
    <nav class="lang" aria-label="${ctx.t("langSwitch")}">${ctx.cfg.site.languages.map((l) => html`<a href="${ctx.href(ctx.altOf(l))}" hreflang="${l}" lang="${l}" title="${LANG_NAMES[l].full}"${l === L ? raw(' aria-current="true"') : ""}>${LANG_NAMES[l].short}</a>`)}</nav>
    <button class="round text-size-trigger" type="button" data-text-size-open data-label="${ctx.t("textSize")}" aria-label="${ctx.t("textSize")} · 100%" title="${ctx.t("textSize")} · 100%" aria-expanded="false" aria-controls="text-size-panel">Aa</button>
    <button class="round" type="button" data-theme-toggle aria-label="${ctx.t("themeToggle")}" title="${ctx.t("themeToggle")}">${icon("moon", "when-light")}${icon("sun", "when-dark")}</button>
  </div>
</div></header>`;
}

/** Ссылка в бота: он сразу знает язык, тему и, если есть, пост. */
export const botLink = (ctx, topic, post) => botUrl(ctx.cfg.site, startParam({ lang: ctx.lang, topic, ...(post ? { id: post.id, date: ctx.dateOf(post) } : {}) }));
/** Подставляет в текст ссылку на бота вместо {bot}. */
export function withBot(ctx, text) {
  const name = ctx.cfg.site.social.telegramBot;
  return text.split("{bot}").flatMap((part, i) => (i ? [html`<a ${extLink(botLink(ctx, "w"))}>@${name}</a>`, part] : [part]));
}
/** Приглашение написать боту: заголовок, пояснение, кнопка. */
export const botInvite = (ctx, topic, title, text, button) => (ctx.cfg.site.social.telegramBot ? html`<section class="suggest"><h2>${ctx.t(title)}</h2><p>${ctx.t(text)}</p><a class="btn" ${extLink(botLink(ctx, topic))}>${icon("telegram")}${ctx.t(button)}</a></section>` : "");

export function footer(ctx) {
  const L = ctx.lang;
  const s = ctx.cfg.site.social;
  return html`<footer class="bottom"><div class="bottom-row">
  <p><strong>${ctx.brand}</strong> ${ctx.t("tagline")}.<br>${ctx.t("footerAbout")}</p>
  <nav class="bottom-links" aria-label="${ctx.t("navAbout")}">
    <a href="${ctx.href(paths.sources(L))}">${ctx.t("navSources")}</a>
    <a href="${ctx.href(paths.voices(L))}">${ctx.t("navVoices")}</a>
    <a href="${ctx.href(paths.about(L))}">${ctx.t("howCounted")}</a>
    <a href="${ctx.href(paths.privacy(L))}">${ctx.t("privacy")}</a>
    <a href="${ctx.href(paths.rss(L))}">RSS</a>
    ${s.telegramBot ? html`<a ${extLink(botLink(ctx, "w"))}>${ctx.t("writeUs")}</a>` : ""}
    ${s.telegramChannel ? html`<a ${extLink(`https://t.me/${s.telegramChannel}`)}>Telegram</a>` : ""}
    ${s.xAccount ? html`<a ${extLink(`https://x.com/${s.xAccount}`)}>X</a>` : ""}
  </nav>
</div></footer>`;
}

/** Пустая картинка: настоящую подставляет скрипт, когда окно открывается. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

export function shareDialog(ctx) {
  return html`<dialog class="share-dialog" id="share-dialog" aria-labelledby="share-title" data-copy-error="${ctx.t("copyError")}" data-share-error="${ctx.t("shareError")}" data-copied="${ctx.t("copied")}">
  <div class="dialog-head"><h2 id="share-title">${ctx.t("sharePostTitle")}</h2><button class="round" type="button" data-share-close aria-label="${ctx.t("close")}">${icon("close")}</button></div>
  <img class="share-preview" data-share-preview src="${BLANK}" alt="${ctx.t("sharePreview")}" width="1200" height="630" hidden>
  <p class="share-caption" data-share-caption></p>
  <div class="share-networks">${["telegram", "facebook", "x", "threads"].map((key) => html`<a data-share-network="${key}" ${extLink("https://t.me/")} aria-label="${PLATFORM_NAME[key]}" title="${PLATFORM_NAME[key]}">${icon(key)}</a>`)}</div>
  <label class="share-url"><span>${ctx.t("shareLink")}</span><span class="share-url-row"><input type="url" readonly data-share-url><button type="button" class="btn" data-share-copy>${icon("copy")}${ctx.t("copyShort")}</button></span></label>
  <div class="share-more"><a data-share-download download hidden>${icon("download")}${ctx.t("saveCard")}</a><button type="button" data-native-share hidden>${icon("share")}${ctx.t("shareMore")}</button></div>
  <p class="share-status" data-share-status role="status" aria-live="polite"></p>
</dialog>`;
}

export function textSizePanel(ctx) {
  return html`<section class="text-size-panel" id="text-size-panel" aria-labelledby="text-size-title" hidden>
    <div class="text-size-head"><span id="text-size-title">${ctx.t("textSize")}</span><button type="button" data-text-size-close aria-label="${ctx.t("close")}">${icon("close")}</button></div>
    <div class="text-size-presets" role="group" aria-labelledby="text-size-title">${TEXT_SIZES.map((percent) => html`<button type="button" data-text-size="${percent}" aria-pressed="${String(percent === 100)}">${percent}%</button>`)}</div>
  </section>`;
}

export function langPrompt(ctx) {
  const alts = Object.fromEntries(ctx.cfg.site.languages.filter((l) => l !== ctx.lang).map((l) => [l, { href: ctx.href(ctx.altOf(l)), label: tr(l, "langPrompt") }]));
  return html`<div class="lang-prompt" hidden data-lang-prompt="${JSON.stringify(alts)}"><a href="${ctx.href(paths.home(ctx.lang))}"></a><button class="round" type="button" data-lang-dismiss aria-label="${ctx.t("close")}">${icon("close")}</button></div>`;
}

// ── реклама и поддержка: всё выключено, пока не заполнено в site.config.mjs ──
export function adSlot(ctx) {
  const direct = ctx.cfg.site.monetization.feedAd;
  if (direct?.name && /^https:\/\//.test(direct.url || "")) {
    return html`<li class="ad" data-feed-ad><span class="ad-label">${ctx.t("adLabel")}</span><a href="${direct.url}" target="_blank" rel="sponsored noopener"><strong>${direct.name}</strong>${direct.text ? html` <span>${direct.text}</span>` : ""}${icon("external")}</a></li>`;
  }
  const a = ctx.cfg.site.monetization.adsense;
  if (ctx.adsenseAllowed !== true || !a?.slots?.feed) return "";
  return html`<li class="ad"><span class="ad-label">${ctx.t("adLabel")}</span><ins class="adsbygoogle" style="display:block" data-ad-client="${a.client}" data-ad-slot="${a.slots.feed}" data-ad-format="auto" data-full-width-responsive="true"></ins>${raw("<script>(adsbygoogle=window.adsbygoogle||[]).push({});</script>")}</li>`;
}
export function sponsorLine(ctx) {
  const s = ctx.cfg.site.monetization.sponsor;
  return s?.name && s?.url ? html`<p class="sponsor">${ctx.t("sponsorLabel")}: <a href="${s.url}" target="_blank" rel="sponsored noopener">${s.name}</a></p>` : "";
}
export function extras(ctx) {
  const channel = ctx.cfg.site.social.telegramChannel;
  const support = ctx.cfg.site.monetization.support;
  if (!channel && !support?.url) return "";
  return html`<div class="extras">${channel ? html`<section><h2>${ctx.t("tgTitle")}</h2><p>${ctx.t("tgText")}</p><a class="btn" ${extLink(`https://t.me/${channel}`)}>${icon("telegram")}${ctx.t("tgButton")}</a></section>` : ""}
  ${support?.url ? html`<section><h2>${ctx.t("supportTitle")}</h2><p>${ctx.t("supportText")}</p><a class="btn" ${extLink(support.url)}>${icon("support")}${ctx.t("supportButton")}</a></section>` : ""}</div>`;
}
