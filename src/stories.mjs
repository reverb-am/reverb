// Сюжеты: какие посты рассказывают об одном событии. Без ИИ и внешних сервисов.
// Внутри языка сравниваем основы слов, между языками — имена в общем «звуковом» виде и числа:
// Ջորկաեֆ / Джоркаефф / Djorkaeff → «jrkf». Точность важнее полноты: лучше две отдельные
// карточки, чем одна, где смешаны разные события.
import { conceptOf, isEvent, scriptOf } from "./lexicon.mjs";

const ARM = { "ա": "a", "բ": "b", "գ": "g", "դ": "d", "ե": "e", "զ": "z", "է": "e", "ը": "", "թ": "t", "ժ": "j", "ի": "i", "լ": "l", "խ": "k", "ծ": "c", "կ": "k", "հ": "", "ձ": "c", "ղ": "k", "ճ": "h", "մ": "m", "յ": "", "ն": "n", "շ": "x", "ո": "o", "չ": "h", "պ": "p", "ջ": "j", "ռ": "r", "ս": "s", "վ": "v", "տ": "t", "ր": "r", "ց": "c", "ւ": "v", "փ": "p", "ք": "k", "օ": "o", "ֆ": "f" };
const RUS = { "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "j", "з": "z", "и": "i", "й": "", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "k", "ц": "c", "ч": "h", "ш": "x", "щ": "x", "ъ": "", "ы": "i", "ь": "", "э": "e", "ю": "u", "я": "a" };

/** Общий вид имени для трёх письменностей: только согласные, близкие звуки слиты. */
export function soundKey(word) {
  let w = word.toLowerCase().normalize("NFC");
  if (/[\u0561-\u0587]/.test(w)) {
    w = w.replace(/և/g, "եւ").replace(/յան(?:ներ)?(?:ին|ից|ով|ում|ի|ը|ն)?$/, "յան");
    if (!w.endsWith("յան")) w = w.replace(/(.{4,}?)(?:ներին|ներից|ներով|ներում|ների|երի|ներ|ից|ով|ում|ին|ի|ը|ն|ս|դ)$/, "$1");
    w = w.replace(/ու/g, "u").replace(/./g, (c) => ARM[c] ?? c);
  } else if (/[а-яё]/.test(w)) {
    w = w.replace(/(.{4,}?)(?:ыми|ого|ому|ами|ями|ом|ем|ой|ей|ым|им|ых|их)$/, "$1").replace(/дж/g, "j").replace(/./g, (c) => RUS[c] ?? c);
  } else {
    w = w.replace(/['’]s?$/, "").replace(/dj|dzh/g, "j").replace(/zh/g, "j").replace(/sch|sh/g, "x").replace(/tch|ch/g, "h").replace(/kh|gh|ck|q|c(?![eiy])/g, "k").replace(/ts|tz|dz|c/g, "c").replace(/ph/g, "f").replace(/w/g, "v").replace(/h(?=[aeiouy]|$)/g, (m, i, s) => (i && s[i - 1] !== "h" ? "h" : ""));
  }
  return (/^[aeiouy]/.test(w) ? "*" : "") + w.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
}

const STOP = new Set(("это как для что при его она они был была были быть есть или если еще ещё уже так также который которая которые которых которого после перед между более менее чтобы только когда где там тут свой своей своего своих этот эта эти этого этой этом один одна одного всех все всё над под про без нет может могут будет будут сегодня вчера заявил заявила сообщил сообщила сообщает сообщили сказал сказала отметил отметила рассказал словам данным " +
  "և եւ որ է են էր էին ու մի մեկ այս այդ այն իր իրենց նա նրա նրանք մեր ձեր ինչ ինչպես երբ որտեղ պետք կա չի չեն եմ ենք եք հետ մասին համար միջև առաջ հետո նաև նաեւ բայց կամ եթե քանի այսօր երեկ ասել ասաց հայտնել հայտնում նշել գրել տեղի ունի ունեն կարող այլ բոլոր միայն ըստ դեպի " +
  "the and for that with this from are was were has have had not but his her its their they you our will would can could about into over after before more than also been being said says new who which when where what how why all any out one two day today").split(/\s+/));

const CHUNK = /[\p{L}][\p{L}\p{M}'’-]*|\d+(?:[.,]\d+)?/gu;
const stem = (w) => (w.length <= 4 ? w : w.slice(0, w.length <= 7 ? 5 : 6));

/**
 * Признаки начала поста: основы слов языка, имена и числа. Первые строки весомее.
 * ordinary — английские слова, которые в этой же подборке встречаются со строчной буквы: в заголовках
 * английской прессы с большой буквы пишут всё подряд, и «Chief» там не имя.
 * У результата есть people: пары соседних имён («Анна Григорян») — это один человек, а не два совпадения.
 */
export function features(text, lang, ordinary = new Set()) {
  const clean = String(text || "")
    .replace(/https?:\/\/\S+|t\.me\/\S+|@\w+/gi, " ")
    .replace(/[՛՞՜]/g, "")
    .slice(0, 420);
  const out = new Map();
  out.people = [];
  let before = null; // предыдущее имя и где оно кончилось
  const add = (key, weight) => out.set(key, Math.max(out.get(key) || 0, weight));
  for (const m of clean.matchAll(CHUNK)) {
    const word = m[0].replace(/['’](?:s|S)?$/, ""); // «Kocharyan’s» — то же имя
    const weight = m.index < 140 ? 1.5 : 1;
    if (/^\d/.test(word)) {
      const n = word.replace(",", ".");
      if (n.replace(/\D/g, "").length >= 2 && !/^20[12]\d$/.test(n)) add(`#${n}`, weight * 0.8);
      continue;
    }
    const lower = word.toLowerCase().replace(/և/g, "եւ");
    if (lower.length < 3 || STOP.has(lower)) continue;
    add(`${lang}:${stem(lower)}`, weight);
    const concept = conceptOf(word, scriptOf(word));
    if (concept) add(`=${concept.concept}`, weight * 0.8);
    if (word[0] !== word[0].toLowerCase() && lower.length >= 4 && !ordinary.has(lower)) {
      const key = soundKey(word);
      if (key.replace("*", "").length >= 3) {
        add(`~${key}`, weight * 1.2);
        if (before && m.index - before.end === 1) out.people.push(`${before.key} ~${key}`);
        before = { key: `~${key}`, end: m.index + m[0].length };
      }
    }
  }
  return out;
}

// Признаки, общие для всех языков: ~имя, #число, =понятие.
const isShared = (key) => key[0] === "~" || key[0] === "#" || key[0] === "=";
const isProof = (key) => key[0] === "~" || (key[0] === "#" && key.length > 3);

/**
 * posts: [{ id, text, lang, createdAt, twin? }] → { group, center }:
 *   group  — id поста → номер сюжета;
 *   center — id поста → насколько он характерен для сюжета, 0…1 (на своём языке);
 * Пары сравниваются по косинусной близости, группы растут по средней близости всех участников.
 * twin — общий номер статьи у издания, которое переводит свои новости: такие посты точно об одном.
 */
export function groupStories(posts, { same = 0.36, cross = 0.46, average = 0.24, wave = 0.47, maxHours = 30, lone = 0.55 } = {}) {
  const ordinary = new Set(posts.filter((p) => p.lang === "en").flatMap((p) => String(p.text).match(/(?<![\p{L}\p{M}'’-])[a-z][a-z'’-]{3,}/gu) || []));
  const items = posts.map((p, i) => ({ i, id: p.id, lang: p.lang, twin: p.twin, t: Date.parse(p.createdAt), f: features(p.text, p.lang, ordinary) }));
  const df = new Map();
  for (const it of items) for (const key of it.f.keys()) df.set(key, (df.get(key) || 0) + 1);
  const n = Math.max(2, items.length);
  // Английских постов в подборке мало: редкость английского слова считаем среди них, иначе «according» выглядит редким.
  const english = Math.max(2, items.filter((it) => it.lang === "en").length);
  for (const it of items) {
    let full = 0;
    let shared = 0;
    it.v = new Map();
    for (const [key, w] of it.f) {
      const d = df.get(key);
      const x = w * Math.log((key.startsWith("en:") ? english : n) / Math.max(1, d));
      // Уникальное слово ни с чем не свяжет, но удлиняет пост. Среди немногих английских статей уникально почти каждое, поэтому там оно весит меньше.
      if (d < 2) { full += (key.startsWith("en:") ? lone * lone : 1) * x * x; if (isShared(key)) shared += x * x * 0.5; continue; }
      if (x <= 0) continue;
      it.v.set(key, x);
      full += x * x;
      if (isShared(key)) shared += x * x;
    }
    it.norm = Math.sqrt(full) || 1;
    it.sharedNorm = Math.sqrt(shared) || 1;
  }

  const people = new Set(items.flatMap((it) => it.f.people));
  /** Сколько разных людей, мест и чисел среди общих признаков: имя с фамилией считаем за одно. */
  const distinct = (keys) => {
    const root = new Map(keys.map((k) => [k, k]));
    const find = (k) => (root.get(k) === k ? k : find(root.get(k)));
    for (const p of keys) for (const q of keys) if (people.has(`${p} ${q}`)) root.set(find(p), find(q));
    return new Set(keys.map(find)).size;
  };

  // Близость всех пар накапливаем по спискам «слово → посты»: так считаются только пары с общими словами.
  const postings = new Map();
  for (const it of items) for (const [key, x] of it.v) { if (!postings.has(key)) postings.set(key, []); postings.get(key).push(it.i, x); }
  const lists = [...postings].map(([key, list]) => ({ list, shared: isShared(key), proof: isProof(key), event: key[0] === "=" && isEvent(key.slice(1)) }));
  const byItem = items.map(() => []);
  lists.forEach((entry) => { for (let k = 0; k < entry.list.length; k += 2) byItem[entry.list[k]].push(entry, k); });
  const key2 = (a, b) => (a < b ? a * n + b : b * n + a);
  const edges = [];
  const links = items.map(() => new Map()); // группа → сумма близостей с каждой соседней группой
  const dot = new Float64Array(n);
  const sharedDot = new Float64Array(n);
  const proofs = new Uint16Array(n);
  const events = new Uint16Array(n);
  for (const it of items) {
    const touched = [];
    const own = byItem[it.i];
    for (let e = 0; e < own.length; e += 2) {
      const { list, shared, proof, event } = own[e];
      const at = own[e + 1];
      const x = list[at + 1];
      for (let k = at + 2; k < list.length; k += 2) {
        const j = list[k];
        if (dot[j] === 0) touched.push(j);
        const xy = x * list[k + 1];
        dot[j] += xy;
        if (shared) { sharedDot[j] += xy; if (proof) proofs[j]++; if (event) events[j]++; }
      }
    }
    for (const j of touched) {
      const other = items[j];
      const sameLang = it.lang === other.lang;
      // Между языками основы слов не совпадают: опираемся на несколько общих имён и чисел сразу.
      // Один и тот же человек (имя и фамилия) — ещё не одна новость: нужно второе имя, число или «что произошло».
      const told = proofs[j] >= 2 && (sameLang || events[j] > 0 || distinct([...it.v.keys()].filter((k) => isProof(k) && other.v.has(k))) >= 2);
      const s = sameLang ? dot[j] / (it.norm * other.norm) : told ? sharedDot[j] / (it.sharedNorm * other.sharedNorm) : 0;
      dot[j] = sharedDot[j] = proofs[j] = events[j] = 0;
      if (s < 0.12 || Math.abs(it.t - other.t) > maxHours * 3600e3) continue;
      links[it.i].set(j, s);
      links[j].set(it.i, s);
      if (s >= (sameLang ? same : cross)) edges.push([s, it.i, j]);
    }
  }

  edges.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
  const group = items.map((_, i) => i);
  const members = new Map(items.map((_, i) => [i, [i]]));
  for (const [, a, b] of edges) {
    const ga = group[a];
    const gb = group[b];
    if (ga === gb) continue;
    const A = members.get(ga);
    const B = members.get(gb);
    if ((links[ga].get(gb) || 0) / (A.length * B.length) < average) continue;
    const [into, from] = A.length >= B.length ? [ga, gb] : [gb, ga];
    for (const x of members.get(from)) { group[x] = into; members.get(into).push(x); }
    members.delete(from);
    // Суммы соседей складываются — пересчитывать все пары заново не нужно.
    for (const [other, sum] of links[from]) {
      links[other].delete(from);
      if (other === into) continue;
      const total = (links[into].get(other) || 0) + sum;
      links[into].set(other, total);
      links[other].set(into, total);
    }
    links[from].clear();
  }

  // Внутри языка: две группы, чьи общие портреты почти совпадают, — одна новость двумя волнами
  // («избран президентом» утром и «27 голосов из 33» днём).
  const portrait = (ids) => {
    const sum = new Map();
    for (const i of ids) for (const [key, x] of items[i].v) sum.set(key, (sum.get(key) || 0) + x / items[i].norm);
    const norm = Math.sqrt([...sum.values()].reduce((a, x) => a + x * x, 0)) || 1;
    for (const [key, x] of sum) sum.set(key, x / norm);
    return sum;
  };
  for (let round = 0; round < 3; round++) {
    const big = [...members].filter(([, ids]) => ids.length >= 3).map(([g, ids]) => ({ g, lang: items[ids[0]].lang, v: portrait(ids) }));
    const waves = [];
    for (let x = 0; x < big.length; x++) for (let y = x + 1; y < big.length; y++) {
      if (big[x].lang !== big[y].lang) continue;
      const [small, large] = big[x].v.size < big[y].v.size ? [big[x].v, big[y].v] : [big[y].v, big[x].v];
      let d = 0;
      for (const [key, w] of small) d += w * (large.get(key) || 0);
      if (d >= wave) waves.push([d, big[x].g, big[y].g]);
    }
    if (!waves.length) break;
    waves.sort((p, q) => q[0] - p[0] || p[1] - q[1] || p[2] - q[2]);
    const paired = new Set();
    for (const [, x, y] of waves) {
      if (paired.has(x) || paired.has(y)) continue;
      paired.add(x).add(y);
      const [into, from] = members.get(x).length >= members.get(y).length ? [x, y] : [y, x];
      for (const i of members.get(from)) { group[i] = into; members.get(into).push(i); }
      members.delete(from);
    }
  }

  // Второй проход: половины одной новости на разных языках. Сравниваем не посты, а целые группы —
  // у группы набор имён, чисел и понятий полнее и надёжнее, чем у отдельного сообщения.
  const profile = (ids) => {
    const sum = new Map();
    for (const i of ids) {
      let norm = 0;
      const own = [];
      for (const [key, x] of items[i].v) if (isShared(key)) { own.push([key, x]); norm += x * x; }
      for (const [key, x] of own) sum.set(key, (sum.get(key) || 0) + x / Math.sqrt(norm));
    }
    // Случайное слово одного поста из десяти не описывает группу.
    for (const [key, x] of sum) if (x < ids.length * 0.035) sum.delete(key);
    const norm = Math.sqrt([...sum.values()].reduce((a, x) => a + x * x, 0)) || 1;
    for (const [key, x] of sum) sum.set(key, x / norm);
    const langs = new Map();
    for (const i of ids) langs.set(items[i].lang, (langs.get(items[i].lang) || 0) + 1);
    const times = ids.map((i) => items[i].t).sort((a, b) => a - b);
    return { ids, sum, lang: [...langs].sort((a, b) => b[1] - a[1])[0][0], t: times[times.length >> 1] };
  };
  const groups = new Map([...members].map(([g, ids]) => [g, profile(ids)]));
  const bridges = [];
  // Переводы одной статьи: связь известна точно, поэтому она идёт раньше любых сравнений.
  const twins = new Map();
  for (const it of items) if (it.twin) { if (!twins.has(it.twin)) twins.set(it.twin, []); twins.get(it.twin).push(it); }
  const translated = new Map();
  for (const list of twins.values()) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
    const [a, b] = [group[list[x].i], group[list[y].i]].sort((p, q) => p - q);
    if (a !== b && groups.get(a).lang !== groups.get(b).lang) translated.set(`${a}:${b}`, (translated.get(`${a}:${b}`) || 0) + 1);
  }
  for (const [pair, count] of translated) bridges.push([1 + count, ...pair.split(":").map(Number)]);
  const byKey = new Map();
  for (const [g, p] of groups) for (const key of p.sum.keys()) if (isProof(key) && df.get(key) <= n * 0.12) { if (!byKey.has(key)) byKey.set(key, []); byKey.get(key).push(g); }
  const checked = new Set();
  for (const list of byKey.values()) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
    const [a, b] = [list[x], list[y]].sort((p, q) => p - q);
    if (checked.has(key2(a, b))) continue;
    checked.add(key2(a, b));
    const A = groups.get(a);
    const B = groups.get(b);
    if (A.lang === B.lang || Math.max(A.ids.length, B.ids.length) < 2 || Math.abs(A.t - B.t) > 14 * 3600e3) continue;
    let dot = 0;
    const names = [];
    let events = 0;
    let rarest = Infinity; // в скольких постах дня встречается самое редкое общее имя или число
    for (const [key, w] of A.sum) {
      const v = B.sum.get(key);
      if (!v) continue;
      dot += w * v;
      if (isProof(key)) { names.push(key); rarest = Math.min(rarest, df.get(key)); }
      else if (key[0] === "=" && isEvent(key.slice(1))) events++;
    }
    // «Никол Пашинян» есть в сотнях постов и ничего не доказывает; «Nissan» или «Джоркаефф» — доказывают.
    // Чем меньше группа, тем строже: у одиночного поста совпадение легче принять за событие.
    const size = Math.min(A.ids.length, B.ids.length);
    const enough = size === 1
      ? rarest <= 6 && dot >= 0.4 || rarest <= 13 && dot >= 0.56
      : rarest <= Math.max(6, n * 0.03) && dot >= (size >= 8 ? 0.36 : 0.41);
    if (names.length < 2) continue;
    // Общие люди и страны ещё не значат, что новость одна: нужно и «кто», и «что произошло».
    // Два редких числа («9464 семьи, 5831 сертификат») убеждают сами.
    const who = distinct(names);
    const numbers = names.filter((k) => k[0] === "#").length;
    const told = who + events >= 3 && (events > 0 || size >= 3) || numbers >= 2 || dot >= 0.7 && events > 0;
    // Когда известно и «кто», и «что», имя одиночного поста может быть и не самым редким за день.
    const clear = size <= 2 && who >= 2 && events > 0 && (who + events >= 4 && dot >= 0.36 && rarest <= n * 0.02 || dot >= 0.42 && rarest <= n * 0.012);
    if (told && (enough || clear)) bridges.push([dot, a, b]);
  }
  bridges.sort((p, q) => q[0] - p[0] || p[1] - q[1] || p[2] - q[2]);
  // Каждая группа присоединяется один раз и к самой похожей: цепочки «похоже на похожее» запрещены.
  const joined = new Set();
  for (const [, a, b] of bridges) {
    const pair = [`${a}:${groups.get(b).lang}`, `${b}:${groups.get(a).lang}`];
    if (pair.some((p) => joined.has(p))) continue;
    pair.forEach((p) => joined.add(p));
    const ga = group[groups.get(a).ids[0]];
    const gb = group[groups.get(b).ids[0]];
    if (ga === gb) continue;
    for (let i = 0; i < group.length; i++) if (group[i] === gb) group[i] = ga;
  }
  const final = new Map();
  items.forEach((it) => { const g = group[it.i]; if (!final.has(g)) final.set(g, []); final.get(g).push(it); });
  const center = new Map();
  for (const [g, list] of final) {
    for (const lang of new Set(list.map((it) => it.lang))) {
      const own = list.filter((it) => it.lang === lang);
      const sum = new Map();
      for (const it of own) for (const [key, x] of it.v) sum.set(key, (sum.get(key) || 0) + x / it.norm);
      const raw = own.map((it) => [...it.v].reduce((acc, [key, x]) => acc + x * sum.get(key), 0) / it.norm);
      const best = Math.max(...raw) || 1;
      own.forEach((it, i) => center.set(it.id, raw[i] / best));
    }
  }
  return { group: new Map(items.map((it) => [it.id, group[it.i]])), center };
}

// Страны, области, столица и должности звучат каждый день — это не «фокус» дня.
const COMMON = new RegExp("^(?:" + [
  "Հայաստան|Հայոց|Հայկական|Երեւան|Երևան|Հանրապետութ|Արցախ|Դաշնութ|Նախագահ|Վարչապետ|Կառավարութ|Ազգային|Մանրամասն|Տեսանյութ",
  "Ռուս|Մոսկվա|Կրեմլ|Սանկտ|ԱՄՆ|Թուրք|Ուկրաին|Իրան|Ադրբեջան|Բաքվ|Բաքու|Վրաստան|Իսրայել|Չինաստ|Ֆրանսի|Գերման|Եվրոպ|Եվրամիութ|Եվրասի|Ամերիկ",
  "Արարատ|Արմավիր|Արագածոտն|Կոտայք|Լոռի|Լոռու|Սյունիք|Տավուշ|Գեղարքունիք|Վայոց|Շիրակ|Գյումրի",
  "Армени|Армян|Ереван|Арцах|Республик|Федерац|Президент|Премьер|Правительств|Министерств|Читайте|Подробн|Телеграм|Спутник",
  "Росси|Москв|Кремл|Санкт|США|Турци|Турец|Турк|Украин|Иран|Азербайджан|Баку|Грузи|Израил|Кита|Франц|Герман|Европ|Евраз|Америк",
  "Арарат|Армавир|Арагацотн|Котайк|Лори|Сюник|Тавуш|Гегаркуник|Вайоц|Ширак|Гюмри|Кавказ",
  "Armenia|Yerevan|Republic|Russia|Turk|Ukrain|Iran|Azerb|Georgia|Europ|Americ|YouTube|Facebook|Telegram|Sputnik|News|Alpha|Room|Subscribe|Instagram",
].join("|") + ")", "iu");

const commonPrefix = (words) => words.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });

/** Словарная форма из встретившихся: «Քոչարյանի, Քոչարյանը» → «Քոչարյան», «Захарову, Захаровой» → «Захарова». */
export function baseForm(bag, lang) {
  const total = [...bag.values()].reduce((a, b) => a + b, 0);
  const usual = [...bag].filter(([, c]) => c >= total * 0.06).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length);
  const top = usual[0][0];
  if (lang === "hy") {
    const bare = top.replace(/(յան)(?:ին|ից|ով|ում|ի|ը|ն)$/, "$1");
    if (bare !== top || top.endsWith("յան")) return bare;
    const cut = top.replace(/(?:ին|ից|ով|ում|ի|ը)$/, "");
    return cut.length >= 4 && cut !== top && (/ը$/.test(top) || [...bag.keys()].some((w) => w !== top && w.startsWith(cut))) ? cut : top;
  }
  const surname = lang === "ru" && top.match(/^(.{3,}ян)(?:а|у|ом|е|ы|ов)?$/)?.[1];
  if (surname) return surname;
  const stem = commonPrefix(usual.filter(([w]) => w.slice(0, 3) === top.slice(0, 3)).map(([w]) => w)).replace(/[аеуыия]$/, "");
  if (lang !== "ru" || stem.length < 4 || top.length - stem.length > 2 || bag.has(stem)) return bag.has(stem) && stem.length >= 4 ? stem : top;
  // Мужские имена и места теряют окончание («Ширака» → «Ширак»), женские фамилии — нет («Захарова»).
  const feminine = /(?:ов|ев|ин|ск)$/.test(stem) && /[аоу]/.test(top.slice(stem.length));
  return !feminine && /[бвгджзклмнпрстфхцчшщ]$/.test(stem) && !/[ьй]/.test(top.slice(stem.length)) ? stem : top;
}

/**
 * Фамилии, места и названия, о которых пишут. Без личных имён («Роберт» почти всегда стоит перед
 * фамилией) и без слов, которые с большой буквы только в начале фразы.
 * → [{ key, forms: { ru, hy, en }, posts: Set(id) }]
 */
export function focusNames(posts) {
  const groups = { hy: new Map(), ru: new Map(), en: new Map() };
  const lower = new Map();
  for (const p of posts) {
    const text = String(p.text).slice(0, 700).replace(/https?:\/\/\S+|[@#][\p{L}\d_]+/gu, " ").replace(/[՛՞՜]/g, "");
    const words = [...text.matchAll(CHUNK)].map((m) => ({ w: m[0].replace(/[-’'].*$/, ""), at: m.index, end: m.index + m[0].length }));
    words.forEach(({ w, at, end }, i) => {
      if (w.length < 5) return;
      if (w[0] === w[0].toLowerCase()) { const k = w.slice(0, 5); lower.set(k, (lower.get(k) || 0) + 1); return; }
      if (w === w.toUpperCase() || COMMON.test(w)) return;
      const key = soundKey(w);
      if (key.replace("*", "").length < 3) return;
      const next = words[i + 1];
      const map = groups[scriptOf(w)];
      if (!map.has(key)) map.set(key, { bag: new Map(), posts: new Set(), total: 0, first: 0, inside: 0 });
      const g = map.get(key);
      g.bag.set(w, (g.bag.get(w) || 0) + 1);
      g.posts.add(p.id);
      g.total++;
      // Внутри фразы с большой буквы пишут только имена; в начале — любое слово.
      if (/[\p{L}\p{M},«(–—-]\s*$/u.test(text.slice(Math.max(0, at - 3), at))) g.inside++;
      if (next && next.at - end === 1 && next.w.length > 3 && next.w[0] !== next.w[0].toLowerCase()) g.first++;
    });
  }
  const names = new Map();
  for (const lang of ["hy", "ru", "en"]) for (const [key, g] of groups[lang]) {
    if (g.posts.size < 2 || g.first > g.total * 0.55 || g.inside < g.total * 0.25) continue;
    const plain = new Set([...g.bag.keys()].map((w) => w.slice(0, 5).toLowerCase()));
    if ([...plain].reduce((sum, k) => sum + (lower.get(k) || 0), 0) > g.total * 0.25) continue; // обычное слово
    if (!names.has(key)) names.set(key, { key, forms: {}, posts: new Set() });
    const name = names.get(key);
    name.forms[lang] = baseForm(g.bag, lang);
    g.posts.forEach((id) => name.posts.add(id));
  }
  return [...names.values()].sort((a, b) => b.posts.size - a.posts.size || a.key.localeCompare(b.key));
}
