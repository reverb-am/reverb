// Даты «дня рейтинга». День = календарные сутки по Еревану.
// Рейтинг за день D публикуется утром D+1, когда у постов было время набрать отклик.

const LOCALES = { hy: "hy-AM", ru: "ru-RU", en: "en-GB" };
export const locale = (lang) => LOCALES[lang] || lang;

const pad = (n) => String(n).padStart(2, "0");

/** Сегодняшняя дата (YYYY-MM-DD) в заданном часовом поясе. */
export function todayIn(timeZone, now = new Date()) {
  const parts = fmt("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isYmd(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const time = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === s;
}

/** Окно дня в UTC: [start, end) в миллисекундах. */
export function dayWindow(ymd, utcOffset = "+04:00") {
  const start = Date.parse(`${ymd}T00:00:00${utcOffset}`);
  const end = Date.parse(`${addDays(ymd, 1)}T00:00:00${utcOffset}`);
  return { start, end };
}

/** Даты X бывают в формате "Tue Dec 10 07:00:30 +0000 2024" — приводим к ISO. */
export function parseTwitterDate(s) {
  if (!s) return null;
  const m = String(s).match(
    /^\w{3} (\w{3}) (\d{1,2}) (\d{2}):(\d{2}):(\d{2}) ([+-]\d{4}) (\d{4})$/
  );
  if (m) {
    const months = "JanFebMarAprMayJunJulAugSepOctNovDec";
    const mm = months.indexOf(m[1]) / 3 + 1;
    const off = `${m[6].slice(0, 3)}:${m[6].slice(3)}`;
    const iso = `${m[7]}-${pad(mm)}-${pad(m[2])}T${m[3]}:${m[4]}:${m[5]}${off}`;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

const cache = new Map();
function fmt(lang, opts) {
  const key = lang + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat(locale(lang), opts));
  return cache.get(key);
}

/** «26 сентября 2026 г.» / «26 սեպտեմբերի, 2026 թ.» / «26 September 2026». */
export function formatDay(ymd, lang, { year = true, weekday = false } = {}) {
  const d = new Date(`${ymd}T12:00:00Z`);
  const opts = { timeZone: "UTC", day: "numeric", month: "long" };
  if (year) opts.year = "numeric";
  if (weekday) opts.weekday = "long";
  return fmt(lang, opts).format(d);
}

/** День как заголовок, без года: «21 декабря», «Դեկտեմբերի 21» — по-армянски месяц идёт первым и пишется с большой буквы. */
export function titleDay(ymd, lang) {
  const s = formatDay(ymd, lang, { year: false });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «21 дек.» / «21 Dec» — для тесных строк. */
export const formatShortDay = (ymd, lang) => fmt(lang, { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${ymd}T12:00:00Z`));

export function formatWeekday(ymd, lang) {
  return fmt(lang, { timeZone: "UTC", weekday: "long" }).format(new Date(`${ymd}T12:00:00Z`));
}

export function formatMonth(ym, lang) {
  const s = fmt(lang, { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(`${ym}-15T12:00:00Z`)
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Время поста по Еревану: «18:40». */
export function formatTime(iso, lang, timeZone) {
  return fmt(lang, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso)
  );
}

/** Календарный день момента в заданном поясе: «2026-12-21». */
export const ymdIn = (timeZone, iso) => todayIn(timeZone, new Date(iso));

/** Короткая числовая дата для карточек: 26.09.2026 */
export function formatNumericDay(ymd) {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}
