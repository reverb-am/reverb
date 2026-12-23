// Опрос дня: самое спорное мнение вчерашнего дня бот публикует в Telegram-канале проекта, а сайт показывает итоги.
// Голоса считает Telegram; сайт читает их с открытой страницы канала, поэтому сервер не нужен.
// Память об опросах — data/polls.json: по ней же бот не повторяет ни фразу, ни человека.
import { join } from "node:path";
import { readJson, writeJson } from "./day-store.mjs";
import { ymdIn } from "./lib/dates.mjs";
import { htmlToText, parseCount } from "./provider/telegram-web.mjs";
import { personKey } from "./resonance.mjs";

/** Варианты ответа и вопрос. По ним же сайт узнаёт свои опросы в канале, поэтому менять их стоит только вместе. */
export const POLL = {
  hy: { ask: "Համաձա՞յն եք", options: ["Այո", "Ոչ", "Դժվարանում եմ պատասխանել"], button: "Ինչպես են արձագանքել ուրիշները" },
  ru: { ask: "Вы согласны?", options: ["Да", "Нет", "Затрудняюсь ответить"], button: "Как отозвались другие" },
  en: { ask: "Do you agree?", options: ["Yes", "No", "Not sure"], button: "How others reacted" },
};
const LIMIT = 300; // длина вопроса в Telegram

// «Он убийца» — обвинение, а не позиция: голосовать о таком нельзя. На сайте такие слова
// остаются с источником, но сами мы их в канал не выносим. То же с вопросами и словами о здоровье и смерти.
const NOT_FOR_POLL = /սպան|սպшն|խոշտանգ|դավաճան|հանցագործ|մահ(?:ացել|վան|աց|ափորձ)|առողջ|ճնշում|հիվանդ|բժշկ|կալանք|բռնաբար|կաշառ|գող(?:ացել|ություն)|убий|убил|убит|пытк|предател|преступ|смерт|умер|покушен|здоров|больниц|врач|арест|изнасил|взятк|украл|kill|murder|tortur|traitor|criminal|death|died|health|hospital|doctor|arrest|rape|bribe|stole|[?՞]/iu;

export const loadPolls = (dataDir) => { const saved = readJson(join(dataDir, "polls.json"), null); return Array.isArray(saved?.polls) ? saved.polls : []; };
export const savePolls = (dataDir, polls) => writeJson(join(dataDir, "polls.json"), { polls });

const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\d]+/gu, "");
export const sameQuote = (a, b) => plain(a) === plain(b);

/** Вопрос опроса: «Фраза» — Имя Фамилия. Вы согласны? */
export function questionOf(opinion, lang) {
  const [a, b] = lang === "en" ? ["“", "”"] : ["«", "»"];
  return `${a}${opinion.quote}${b} — ${opinion.who}. ${POLL[lang].ask}`;
}

// Позиция («нужно», «нельзя», «на самом деле») годится для голосования лучше, чем отчёт о своих делах («планируем», «приехал»).
const STAND = /պետք է|պետք չէ|պիտի|պարտավոր|անհրաժեշտ|կարելի չէ|չի կարելի|իրականում|անարդար|սխալ|ճիշտ|երբեք|ոչ մի|լավագույն|ավելի (?:լավ|վատ)|նշանակալի|нужн|надо|должн|нельзя|на самом деле|никогда|неправ|справедлив|лучше|хуже|should|must|never|need to|better|worse|wrong/iu;
const DEEDS = /(?:^|[^\p{L}])(?:եմ|ենք|տամ|անեմ|իմ)(?:[^\p{L}]|$)|\p{L}{3,}(?:եցի|եցինք|ացի|ացինք)(?:[^\p{L}]|$)|(?:^|[^\p{L}])(?:я|мы|мной|мною|нами|I|we)(?:[^\p{L}]|$)|կտևի|նախատեսվ|планиру|займ[её]т/iu;
const stand = (quote) => (DEEDS.test(quote) ? -2 : 0) + (STAND.test(quote) ? 1 : 0);

/** Какое мнение вынести на голосование: спорные впереди; без повторов и без обвинений. skip — номера постов, от которых отказался редактор. */
export function pickPoll(opinions, lang, recent = [], skip = new Set()) {
  const people = new Set(recent.slice(0, 7).map((p) => personKey(p.who)));
  const version = (o) => o.posts.find((p) => p.lang === lang) || o.post;
  const rank = (o) => (o.kind === "said" ? 0.5 : 2) + stand(version(o).opinion.quote);
  for (const o of opinions.map((x, i) => [rank(x), i, x]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, , x]) => x)) {
    const post = version(o);
    const { quote, who } = post.opinion;
    if (o.posts.some((p) => skip.has(p.id)) || NOT_FOR_POLL.test(quote) || people.has(personKey(who)) || recent.some((p) => sameQuote(p.quote, quote))) continue;
    const question = questionOf(post.opinion, lang);
    if (question.length <= LIMIT) return { post, question, options: POLL[lang].options };
  }
  return null;
}

/** Наши опросы на странице t.me/s/<канал>, от новых к старым. Чужие и служебные записи не берём. */
export function parsePolls(html, channel) {
  const out = [];
  for (const block of html.split('<div class="tgme_widget_message_wrap').slice(1)) {
    const question = htmlToText(block.match(/tgme_widget_message_poll_question">([\s\S]*?)<\/div>/)?.[1] || "").replace(/\s+/g, " ");
    const id = Number(block.match(/data-post="[^"/]+\/(\d+)"/)?.[1]);
    const at = block.match(/<time datetime="([^"]+)"/)?.[1];
    const options = [...block.matchAll(/poll_option_percent">\s*(\d+)%[\s\S]*?poll_option_text">([\s\S]*?)<\/div>/g)].map((m) => [htmlToText(m[2]), Number(m[1])]);
    const lang = Object.keys(POLL).find((l) => question.endsWith(POLL[l].ask) && POLL[l].options.every((text, i) => options[i]?.[0] === text));
    if (!lang || !id || !Number.isFinite(Date.parse(at))) continue;
    const said = question.slice(0, -POLL[lang].ask.length).trim().replace(/\.$/, "");
    const cut = said.lastIndexOf(" — ");
    if (cut < 0) continue;
    out.push({ id, lang, at: new Date(at).toISOString(), url: `https://t.me/${channel}/${id}`, quote: said.slice(0, cut).replace(/^[«“]|[»”]$/gu, ""), who: said.slice(cut + 3), yes: options[0][1], no: options[1][1], unsure: options[2][1], votes: parseCount(htmlToText(block.match(/message_voters">([^<]*)/)?.[1] || "")) || 0 });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** Свежие итоги поверх сохранённых. Опросы, которые уже ушли с первой страницы канала, остаются с последним счётом. */
export function mergePolls(known, fresh) {
  const all = new Map(known.map((p) => [p.url, p]));
  for (const p of fresh) all.set(p.url, p);
  return [...all.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 400);
}

export const pollToday = (polls, timeZone, now = Date.now()) => polls.find((p) => ymdIn(timeZone, p.at) === ymdIn(timeZone, new Date(now).toISOString())) || null;
