import { locale } from "./dates.mjs";

const nf = new Map();
function numberFormat(lang, opts = {}) {
  const key = lang + JSON.stringify(opts);
  if (!nf.has(key)) nf.set(key, new Intl.NumberFormat(locale(lang), opts));
  return nf.get(key);
}

export const formatNumber = (n, lang) => numberFormat(lang).format(Math.round(n || 0));

export function formatCompact(n, lang) {
  n = Number(n) || 0;
  if (n < 10000) return formatNumber(n, lang);
  return numberFormat(lang, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export const formatDecimal = (n, lang, digits = 1) =>
  numberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

/** Порядковое: 1-ին / 2-րդ · 1-е · 1st */
export function ordinal(n, lang) {
  if (lang === "hy") return n === 1 ? "1-ին" : `${n}-րդ`;
  if (lang === "ru") return `${n}-е`;
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

const pr = new Map();
/** plural("ru", 3, {one:"пост", few:"поста", many:"постов"}) → "поста" */
export function plural(lang, n, forms) {
  if (!pr.has(lang)) pr.set(lang, new Intl.PluralRules(locale(lang)));
  const cat = pr.get(lang).select(n);
  return forms[cat] ?? forms.other ?? forms.many ?? forms.one;
}
