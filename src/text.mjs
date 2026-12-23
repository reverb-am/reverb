// Текст поста для показа. Общий код сборки и браузера. Смысл и слова автора не меняются:
// убираем только украшения в начале строки и служебные хвосты («Подробнее», голая ссылка).
const DECOR = /^(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}\u{2022}\u{25AA}\u{25AB}\u{25A0}-\u{25FF}\u{203C}\u{2049}|]|[0-9#*]\u{FE0F}?\u{20E3}|\s)+/u;
const TAIL = /(?:^|[\s.:։․—–-])(?:ավելին|մանրամասն(?:եր(?:ը|ն)?)?|հղումով|подробн(?:ее|ости|ей)|читать (?:далее|полностью|на сайте)|читайте (?:далее|на сайте)|полный текст|видео|տեսանյութ(?:ը|եր)?|details|read more|full story)[^\p{L}\d]*$/iu;
const URL_TAIL = /\s*(?:\(?https?:\/\/[^\s)]+\)?|\b(?:www\.)?[a-z0-9-]+\.(?:am|com|net|org|news|ru|info)\/\S*)\s*$/iu;

/** Чистый текст и ссылка на материал, если пост заканчивается ею. */
export function tidy(text) {
  let s = String(text || "").trim();
  let link = null;
  for (let i = 0; i < 6; i++) {
    const before = s;
    const url = s.match(URL_TAIL);
    if (url) { const found = url[0].match(/https?:\/\/[^\s)]+/)?.[0]; if (found) link = found; s = s.slice(0, url.index).trim(); }
    if (s.length > 40) s = s.replace(TAIL, (m) => (/^[.։]/.test(m) ? m[0] : "")).replace(/[\s—–:․՝👇⬇➡🔗-]+$/u, "").trim();
    s = s.replace(/(?:\s*#[\p{L}\d_]+){2,}\s*$/u, "").trim();
    if (s === before) break;
  }
  return { text: s || String(text || "").trim(), link };
}

export const undecorate = (line) => { const s = line.replace(DECOR, ""); return s.length >= 3 ? s : line.trim(); };

// После заголовка точку не ставят. Многоточие и сокращения («2026 г.», «5 млн.») остаются.
const SHORT = /(?:^|[\s\d(«.-])(?:\p{L}{1,2}|тыс|млн|млрд|руб|долл|проц|мин|сек|чел|обл|մլն|մլրդ|հզ|inc|ltd|etc|jr|sr)\.$/iu;
const unstop = (s) => (/[\u0531-\u0587]/.test(s) ? s.replace(/(?<=\p{L})[։:]$/u, "") : /[\p{L}\d»”")]\.$/u.test(s) && !SHORT.test(s) ? s.slice(0, -1) : s);

/** Заголовок и продолжение. Заголовок — первая строка или первое предложение, если они внятной длины. */
export function splitHeadline(text) {
  const { title, body } = split(text);
  return { title: unstop(title), body };
}
function split(text) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { title: "", body: "" };
  const first = undecorate(lines[0]);
  const letters = (first.match(/\p{L}/gu) || []).length;
  if (lines.length > 1 && letters >= 10 && first.length <= 190) return { title: first, body: lines.slice(1).map(undecorate).join("\n") };
  const whole = [first, ...lines.slice(1).map(undecorate)].join("\n");
  if (whole.length <= 190) return { title: whole, body: "" };
  const sentence = whole.match(/^[\s\S]{30,190}?[.!?։…»](?=\s+[\p{Lu}«"“])/u);
  if (sentence) return { title: sentence[0].trim(), body: whole.slice(sentence[0].length).trim() };
  return { title: "", body: whole };
}

/** Одна строка для списков, карточек соцсетей и сводок. */
export function oneLine(text, max = 120) {
  const { title, body } = splitHeadline(tidy(text).text);
  const s = (title || body).replace(/\s+/g, " ").replace(/https?:\/\/\S+/g, "").trim();
  if (s.length <= max) return unstop(s);
  const head = s.slice(0, max);
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space > max * 0.6 ? space : max).replace(/[\s,.:;—–-]+$/, "")}…`;
}

const HY = { "ու": "u", "և": "ev", "ա": "a", "բ": "b", "գ": "g", "դ": "d", "ե": "e", "զ": "z", "է": "e", "ը": "y", "թ": "t", "ժ": "zh", "ի": "i", "լ": "l", "խ": "kh", "ծ": "ts", "կ": "k", "հ": "h", "ձ": "dz", "ղ": "gh", "ճ": "ch", "մ": "m", "յ": "y", "ն": "n", "շ": "sh", "ո": "o", "չ": "ch", "պ": "p", "ջ": "j", "ռ": "r", "ս": "s", "վ": "v", "տ": "t", "ր": "r", "ց": "ts", "ւ": "v", "փ": "p", "ք": "k", "օ": "o", "ֆ": "f" };
const RU = { "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo", "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "kh", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "shch", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya" };
/** Армянское или русское имя латиницей: «Խաչատրյան», «Хачатрян» → «Khachatryan». */
export function latin(name) {
  const s = String(name || "").toLowerCase().replace(/^ե/, "ye").replace(/^ո(?!ւ)/, "vo").replace(/ու|./gu, (c) => HY[c] ?? RU[c] ?? c);
  return s.replace(/(^|[\s-])(\p{L})/gu, (m, gap, c) => gap + c.toUpperCase());
}

const HY_RU = { "ու": "у", "յա": "я", "յու": "ю", "և": "ев", "ա": "а", "բ": "б", "գ": "г", "դ": "д", "ե": "е", "զ": "з", "է": "э", "ը": "ы", "թ": "т", "ժ": "ж", "ի": "и", "լ": "л", "խ": "х", "ծ": "ц", "կ": "к", "հ": "", "ձ": "дз", "ղ": "г", "ճ": "ч", "մ": "м", "յ": "й", "ն": "н", "շ": "ш", "ո": "о", "չ": "ч", "պ": "п", "ջ": "дж", "ռ": "р", "ս": "с", "վ": "в", "տ": "т", "ր": "р", "ց": "ц", "ւ": "в", "փ": "п", "ք": "к", "օ": "о", "ֆ": "ф" };
/** Армянское имя по-русски: «Ղազարյան» → «Казарян», «Հակոբ» → «Акоп», «Վահե» → «Ваге». */
export function cyrillic(name) {
  return String(name || "").split(/(\s+|-)/).map((part) => {
    const w = part.toLowerCase().replace(/^ղ/, "к").replace(/^ո(?!ւ)/, "во").replace(/(?<=[ա-և])հ(?=[եէ])|(?<=[բ-դզթ-կձ-նշչ-վտ-ցփք])հ/gu, "г").replace(/բ$/, "п").replace(/իա/g, "иа").replace(/յու|յա|ու|./gu, (c) => HY_RU[c] ?? c).replace(/нн+/g, "нн");
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join("");
}

export const domainOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
