// Резонанс: не что случилось, а кто что сказал — и как на это отозвались.
// Мнение узнаём по оформлению, без ИИ: в заголовке рядом с фразой стоят имя и фамилия
// («…»․ Տիգրան Աբրահամյան / Арман Абовян: … / “…”: Narek Karapetyan).
//
// Балл резонанса = 100 × (0,4 × заметность + 0,4 × несогласие + 0,2 × ответы):
//   заметность — место поста среди постов своей площадки (scoring.mjs);
//   несогласие — доля неодобряющих реакций: половина и больше — это максимум; малое число реакций сдерживается;
//   ответы     — сколько других людей высказались о том же событии.
import { echoShare } from "./scoring.mjs";
import { soundKey } from "./stories.mjs";
import { splitHeadline, tidy } from "./text.mjs";
import { mood } from "./mood.mjs";

export const RESONANCE = { heat: 0.4, dispute: 0.4, answers: 0.2 };
/** С какого числа оценок («за» и «против» вместе) говорим о мнении читателей. */
export const ENOUGH = 10;

const HY = "[Ա-Ֆ][ա-ֆև]+";
const RU = "[А-ЯЁ][а-яё]+";
const EN = "[A-Z][a-z]+";
const PERSON = {
  hy: `${HY} (?:${HY}[ -])?${HY}(?:յան|յանց|ունի|ենց)(?:ը|ն)?`,
  ru: `${RU} (?:${RU}[ -])?${RU}(?:ян|янц|уни)`,
  en: `${EN} (?:${EN}[ -])?${EN}(?:yan|ian|yants|uni)`,
};
const RULES = Object.fromEntries(Object.entries(PERSON).map(([lang, name]) => [lang, [
  // «Фраза»: Имя Фамилия
  { re: new RegExp(`^([\\s\\S]+?)\\s*[.․։:՝,—–-]+\\s*(${name})\\s*$`, "u"), quote: 1, who: 2 },
  { re: new RegExp(`^([\\s\\S]+?[»”"])\\s*[.․։:՝,—–-]*\\s*(${name})\\s*$`, "u"), quote: 1, who: 2 },
  // Имя Фамилия: фраза
  { re: new RegExp(`^(${name})\\s*[.․։:]\\s*([\\s\\S]+)$`, "u"), quote: 2, who: 1 },
]]));

// Это анонс, эфир или рассказ о человеке, а не его слова.
const NOT_WORDS = /(?:^|[^\p{L}])(?:live|ուղիղ|онлайн|прямой эфир|հարցազրույց\p{L}*|интервью|interview|podcast|подкаст|փոդքաստ|հյուրը|в гостях|брифинг|ասուլիս\p{L}*|տեսանյութ\p{L}*|видео|video|ֆոտո\p{L}*|фото|photo)(?:[^\p{L}]|$)|(?:մասին|վերաբերյալ|կապակցությամբ)[»”"]?$/iu;
// Прямые призывы к насилию и слова, которые лишают людей человеческого достоинства. Непопулярное — да, это — нет.
const BEYOND = /(?:սպանել է պետք|պետք է սպանել|գնդակահարել|կախել է պետք|убить их|их надо убить|расстрел(?:ять|ивать)|повесить их|вырезать их|недочеловек|нелюд|թուրքի լակոտ|թուրքի սերմ|kill them|subhuman)/iu;

const letters = (s) => (s.match(/\p{L}/gu) || []).length;
const words = (s) => (s.match(/[\p{L}\d][\p{L}\p{M}\d'’-]*/gu) || []).length;

/** Убирает кавычки вокруг всей фразы, но не трогает кавычки внутри неё. */
function bare(value) {
  let s = value.trim().replace(/[\s,.․։:՝—–-]+$/u, "").trim();
  const wrap = s.match(/^[«“"„]([\s\S]*)[»”"]$/u);
  if (wrap && !/[«»“”"]/.test(wrap[1])) s = wrap[1].trim();
  const open = (s.match(/«/g) || []).length;
  const close = (s.match(/»/g) || []).length;
  if (open > close) s = s.replace(/^«/, "");
  if (close > open) s = s.replace(/»$/, "");
  return s.trim();
}

/** Должность рядом с именем в начале следующей строки: «Քաղաքագետ Գարիկ Քեռյանի ֆեյսբուքյան գրառումը». */
function roleOf(body, who) {
  const line = body.split("\n").map((l) => l.trim()).find(Boolean) || "";
  const at = line.indexOf(who);
  if (at < 4 || at > 95) return "";
  const role = line.slice(0, at).trim().replace(/[՝,]$/, "");
  return /[.․։:;!?—–]|\d{2}/u.test(role) || words(role) > 11 ? "" : role;
}

/** Слова человека в посте: { who, role?, quote, on? } или null. on — где сказано, если СМИ пересказывает соцсеть. */
export function opinionOf(post) {
  const rules = RULES[post.lang];
  if (!rules || post.isRetweet) return null;
  const { title, body } = splitHeadline(tidy(post.text).text);
  const line = title.replace(/[՛՞՜]/g, (c) => c).replace(/\s+/g, " ");
  if (!line || NOT_WORDS.test(line) || BEYOND.test(post.text)) return null;
  // Знаки вопроса и ударения внутри армянского слова мешают узнать имя, но в самой фразе они нужны.
  for (const { re, quote, who } of rules) {
    const m = line.match(re);
    if (!m) continue;
    const said = bare(m[quote]);
    if (letters(said) < 25 || words(said) < 5 || said.length > 230) continue;
    const name = m[who].replace(/(յան|յանց|ունի|ենց)(?:ը|ն)$/u, "$1");
    if (said.includes(name)) continue;
    const role = roleOf(body, name);
    const near = body.slice(0, 260);
    const on = /ֆեյսբուքյան|Facebook-(?:ի|ում|յան)|(?:странице|пост[е]?)\s+в\s+(?:Facebook|Фейсбук)|в (?:Facebook|Фейсбуке)/iu.test(near) ? "facebook" : null;
    return { who: name, ...(role ? { role } : {}), quote: said, ...(on ? { on } : {}) };
  }
  return null;
}

/** Один и тот же человек в разных написаниях: Նարեկ Կարապետյան = Нарек Карапетян. */
export const personKey = (who) => who.split(/[\s-]+/).map(soundKey).join(" ");

/** Сколько несогласия в реакциях, 0…1. */
export function dispute({ yes, no }) {
  const n = yes + no;
  return n ? Math.min(1, (2 * no) / n) * (n / (n + ENOUGH)) : 0;
}

/**
 * Мнения готового выпуска (resolveDay), от самых резонансных. На человека — одно, на издателя — не больше cap,
 * на событие — не больше трёх. У каждого: пост, аудитории, что сказали другие о том же.
 */
export function resonance(day, { limit = 30, cap = 6, perStory = 3 } = {}) {
  const all = [];
  for (const story of day.stories) {
    const people = new Map();
    for (const id of story.members) {
      const post = day.posts[id];
      if (!post.opinion || post.author.anonymous || !post.author.org) continue;
      const key = personKey(post.opinion.who);
      if (!people.has(key)) people.set(key, []);
      people.get(key).push(post);
    }
    const said = [...people].map(([key, posts]) => {
      posts.sort((a, b) => b.base - a.base || a.createdAt.localeCompare(b.createdAt));
      const byOrg = new Map();
      for (const p of posts) {
        const m = mood(p.reactions);
        const seen = byOrg.get(p.author.org);
        if (seen) { seen.yes += m.yes; seen.no += m.no; } else byOrg.set(p.author.org, { author: p.author, yes: m.yes, no: m.no });
      }
      const audiences = [...byOrg.values()].filter((a) => a.yes + a.no >= ENOUGH).map((a) => ({ ...a, share: a.no / (a.yes + a.no) })).sort((a, b) => b.yes + b.no - a.yes - a.no);
      const total = [...byOrg.values()].reduce((s, a) => ({ yes: s.yes + a.yes, no: s.no + a.no }), { yes: 0, no: 0 });
      return { key, post: posts[0], posts, story, audiences, total, heat: posts[0].base, dispute: dispute(total) };
    });
    for (const o of said) {
      const others = said.filter((x) => x !== o);
      o.answers = [...others].sort((a, b) => b.heat - a.heat);
      o.score = 100 * (RESONANCE.heat * o.heat + RESONANCE.dispute * o.dispute + RESONANCE.answers * echoShare(others.length));
      all.push(o);
    }
  }
  all.sort((a, b) => b.score - a.score || b.post.createdAt.localeCompare(a.post.createdAt) || a.post.id.localeCompare(b.post.id));
  const used = { person: new Set(), org: new Map(), story: new Map() };
  const out = [];
  for (const o of all) {
    const org = o.post.author.org;
    if (out.length >= limit) break;
    if (used.person.has(o.key) || (used.org.get(org) || 0) >= cap || (used.story.get(o.story.id) || 0) >= perStory) continue;
    used.person.add(o.key);
    used.org.set(org, (used.org.get(org) || 0) + 1);
    used.story.set(o.story.id, (used.story.get(o.story.id) || 0) + 1);
    out.push({ ...o, kind: kindOf(o) });
  }
  return out;
}

/** against — читатели в основном не согласны; split — разделились; said — просто сказано. */
export function kindOf({ audiences, total }) {
  const n = total.yes + total.no;
  if (n < ENOUGH) return "said";
  const share = total.no / n;
  const apart = audiences.some((a) => a.share >= 0.6) && audiences.some((a) => a.share <= 0.4);
  if (apart || share > 0.3 && share < 0.6) return "split";
  return share >= 0.6 ? "against" : "said";
}
