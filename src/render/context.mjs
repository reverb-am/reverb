// Контекст страницы: язык, относительные ссылки, абсолютные адреса, переводы и настройки карточек.
import { posix } from "node:path";
import { t } from "../i18n.mjs";
import { ymdIn } from "../lib/dates.mjs";

/** Относительная ссылка со страницы fromPath на путь сайта to (работает на любом хостинге и в подпапке). */
export function relHref(fromPath, to) {
  if (/^[a-z]+:/i.test(to)) return to;
  const fromDir = fromPath.endsWith("/") ? fromPath : `${posix.dirname(fromPath)}/`.replace("//", "/");
  const [, target, rest] = to.match(/^([^#?]*)(.*)$/);
  let rel = posix.relative(fromDir, target) || ".";
  if (target.endsWith("/")) rel += "/";
  return rel + rest;
}

export const paths = {
  home: (lang) => `/${lang}/`,
  day: (lang, date) => `/${lang}/d/${date}/`,
  // Дата в адресе — чтобы старая ссылка на пост могла привести хотя бы к его дню.
  entry: (lang, date, id) => `/${lang}/p/${date}/${id}/`,
  archive: (lang) => `/${lang}/archive/`,
  sources: (lang) => `/${lang}/sources/`,
  voices: (lang) => `/${lang}/voices/`,
  resonance: (lang) => `/${lang}/resonance/`,
  about: (lang) => `/${lang}/about/`,
  privacy: (lang) => `/${lang}/privacy/`,
  rss: (lang) => `/${lang}/rss.xml`,
  data: (name) => `/data/${name}.json`,
  ogDay: (lang, date) => `/og/${lang}/d/${date}.png`,
  ogEntry: (lang, id) => `/og/${lang}/p/${id}.png`,
  ogDefault: (lang) => `/og/${lang}/default.png`,
};

/**
 * pagePath — путь страницы на сайте; altOf(lang) — тот же раздел на другом языке.
 * hasPage(id) — есть ли у поста своя страница; cardOf(lang, post) — картинка для соцсетей.
 */
export function makeCtx(base, { lang, pagePath, altOf, absoluteLinks = false }) {
  const { cfg } = base;
  const tz = cfg.site.timeZone;
  const href = (to) => (absoluteLinks ? cfg.siteUrl + to : relHref(pagePath, to));
  const brand = cfg.site.brand[lang];
  const tr = (key, vars) => t(lang, key, { brand, ...vars });
  const dateOf = (post) => ymdIn(tz, post.createdAt);
  const asset = (p) => `${href(`/assets/${p}`)}?v=${base.assetVersion}`;
  return {
    ...base, lang, pagePath, brand, href, asset, altOf: altOf || paths.home, t: tr, dateOf,
    abs: (p) => cfg.siteUrl + p,
    ui: {
      lang, tz, t: tr, sprite: asset("icons.svg"), reference: null,
      pageHref: (post) => (base.hasPage?.(post.id) ? href(paths.entry(lang, dateOf(post), post.id)) : ""),
      shareUrl: (post) => cfg.siteUrl + paths.entry(lang, dateOf(post), post.id),
      cardImage: (post) => (base.cardOf ? href(base.cardOf(lang, post)) : ""),
    },
  };
}
