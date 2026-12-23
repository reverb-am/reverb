// Каркас HTML-документа: <head> для поиска и соцсетей, шапка, подвал, скрипты.
import { html, raw, esc, toString } from "../lib/html.mjs";
import { TEXT_SIZES } from "../reading.mjs";
import { useSprite } from "../ui/story.mjs";
import { footer, header, langPrompt, shareDialog, textSizePanel } from "./components.mjs";
import { paths } from "./context.mjs";

const OG_LOCALE = { hy: "hy_AM", ru: "ru_RU", en: "en_US" };

export function renderDocument(ctx, page, { path, noindex = false, counted = true } = {}) {
  useSprite(ctx.ui.sprite);
  const s = ctx.cfg.site;
  const canonical = ctx.abs(path);
  const og = ctx.abs(page.ogImage || paths.ogDefault(ctx.lang));
  // Размер текста и оформление применяются до первого показа, чтобы страница не мигала.
  const init = raw(`<script>(()=>{var r=document.documentElement,p=100;try{var t=localStorage.getItem("rz-theme");if(t==="dark"||t==="light")r.dataset.theme=t;var v=localStorage.getItem("rz-text-size");if(v==="180")v="170";if(${JSON.stringify(TEXT_SIZES.map(String))}.includes(v))p=Number(v)}catch(e){}r.style.setProperty("--font-scale",String(p/100));r.dataset.textSize=String(p);r.toggleAttribute("data-text-large",p>=140);r.classList.add("js")})()</script>`);
  const adsense = ctx.adsenseAllowed === true ? raw(`<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(s.monetization.adsense.client)}" crossorigin="anonymous"></script>`) : "";
  // spa: false — выбор темы или поиск меняют адрес без перезагрузки, новым просмотром это не считаем.
  const analytics = counted && s.analytics.cloudflareToken ? raw(`<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(s.analytics.cloudflareToken)}","spa":false}'></script>`) : "";
  const body = toString(page.body(ctx));
  return `<!doctype html>\n${toString(html`<html lang="${ctx.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
${noindex ? raw('<meta name="robots" content="noindex">') : ""}
<link rel="canonical" href="${canonical}">
${s.languages.map((l) => html`<link rel="alternate" hreflang="${l}" href="${ctx.abs(ctx.altOf(l))}">`)}
<link rel="alternate" hreflang="x-default" href="${ctx.abs(ctx.altOf(s.defaultLanguage))}">
<link rel="alternate" type="application/rss+xml" title="${ctx.brand}" href="${ctx.abs(paths.rss(ctx.lang))}">
<meta property="og:type" content="${page.article ? "article" : "website"}">
<meta property="og:site_name" content="${ctx.brand}">
<meta property="og:title" content="${page.ogTitle || page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${OG_LOCALE[ctx.lang] || ctx.lang}">
<meta name="twitter:card" content="summary_large_image">
${s.social.xAccount ? html`<meta name="twitter:site" content="@${s.social.xAccount}">` : ""}
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#151517" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${ctx.asset("reverb-mark.png")}" type="image/png">
<link rel="apple-touch-icon" href="${ctx.href("/apple-touch-icon.png")}">
<link rel="stylesheet" href="${ctx.asset("site.css")}">
${init}
${adsense}
${page.jsonLd ? raw(`<script type="application/ld+json">${JSON.stringify(page.jsonLd).replace(/</g, "\\u003c")}</script>`) : ""}
</head>
<body>
<a class="skip" href="#main">${ctx.t("skip")}</a>
${header(ctx, page.active)}
<main id="main">${raw(body)}</main>
${footer(ctx)}
${shareDialog(ctx)}
${textSizePanel(ctx)}
${langPrompt(ctx)}
<script src="${ctx.asset("app.js")}" defer></script>
${analytics}
</body>
</html>`)}\n`;
}

/** Прежний адрес поста: сразу открывает to. Если ссылкой поделятся ещё раз, в соцсети останутся заголовок и картинка дня.
 *  no-referrer: переход с нашего же адреса счётчик не признал бы визитом, а человек пришёл по ссылке извне. */
export function renderMoved(ctx, { to, title, image }) {
  const target = ctx.href(to);
  return `<!doctype html>\n${toString(html`<html lang="${ctx.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark">
<title>${title} · ${ctx.brand}</title>
<meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0; url=${target}">
<link rel="canonical" href="${ctx.abs(to.split("#")[0])}">
<meta property="og:site_name" content="${ctx.brand}"><meta property="og:title" content="${title}"><meta property="og:image" content="${ctx.abs(image)}"><meta name="twitter:card" content="summary_large_image">
</head><body><a href="${target}">${ctx.t("opening")}</a></body></html>`)}\n`;
}
