// Вымышленные издатели и посты для тестов. Похожи на настоящие по форме, но событий таких не было.
import { expandSources } from "../src/sources.mjs";
import siteConfig from "../site.config.mjs";

export const site = { ...siteConfig, topN: 25, maxPerAuthor: 2 };
export const rules = { includeReplies: false, searchMinFollowers: 1000, keepTop: 200, keepPerFilter: 30, excerptChars: 420 };
export const sources = expandSources({
  publishers: [
    { id: "alpha", name: "Альфа Тест", group: "media", site: "alpha.example", telegram: ["alpha_ru", "alpha_hy"], youtube: "UCaaaaaaaaaaaaaaaaaaaaaa" },
    { id: "beta", name: "Բետա Թեստ", group: "media", telegram: "beta_hy" },
    { id: "gamma", name: "Gamma Test", group: "media", telegram: "gamma_en" },
    { id: "delta", name: "Дельта Тест", group: "sport", telegram: "delta_ru", topic: "sport" },
    { id: "ghost", name: "Призрак", group: "anonymous", telegram: "ghost_ru", anonymous: true },
    { id: "shade", name: "Тень", group: "anonymous", telegram: "shade_ru", anonymous: true },
  ],
  searches: [], rules, budget: { costPer1000Tweets: 0.15, maxTweetsPerRun: 100, monthlyBudgetUsd: 100 },
});

let counter = 0;
export function post(handle, text, { at = "2026-12-21T08:00:00Z", views = 1000, reactions = [["👍", 10]], lang, platform = "telegram", id, ...rest } = {}) {
  const n = id || ++counter;
  const likes = reactions.reduce((sum, [, c]) => sum + c, 0);
  return {
    id: platform === "youtube" ? `yt_${n}` : `tg_${handle}_${n}`, platform, url: platform === "youtube" ? `https://www.youtube.com/watch?v=${n}` : `https://t.me/${handle}/${n}`, text,
    lang: lang || (/[\u0531-\u0587]/.test(text) ? "hy" : /[а-я]/i.test(text) ? "ru" : "en"), createdAt: at,
    author: { handle, name: handle, avatar: null, verified: false, followers: 5000, url: `https://t.me/${handle}`, ...(platform === "youtube" ? { channelId: handle } : {}) },
    metrics: { likes, reposts: null, quotes: null, replies: null, views }, metricsKnown: true, reactions, media: [], urls: [], link: null, quoted: null, isReply: false, isRetweet: false, ...rest,
  };
}

/** День с одним событием на трёх языках, одним спортивным и россыпью отдельных новостей. */
export function sampleDay() {
  const list = [
    post("alpha_ru", "Мост Мелконян в Гюмри открыли после ремонта\nСтоимость работ составила 740 миллионов драмов, сообщил мэр Варданян.", { at: "2026-12-21T06:00:00Z", views: 5000, reactions: [["👍", 80], ["👎", 10]] }),
    post("beta_hy", "Գյումրիում վերանորոգումից հետո բացվել է Մելքոնյան կամուրջը\nԱշխատանքների արժեքը 740 միլիոն դրամ է, հայտնել է քաղաքապետ Վարդանյանը։", { at: "2026-12-21T06:30:00Z", views: 3000, reactions: [["👎", 70], ["👍", 12]] }),
    post("alpha_hy", "Մելքոնյան կամուրջը բացվել է Գյումրիում, արժեքը՝ 740 միլիոն դրամ, ասել է Վարդանյանը", { at: "2026-12-21T06:40:00Z", views: 900 }),
    post("delta_ru", "Мост Мелконян в Гюмри снова открыт: 740 миллионов драмов, мэр Варданян поблагодарил строителей", { at: "2026-12-21T07:00:00Z", views: 800 }),
    post("gamma_en", "Melkonyan bridge reopens in Gyumri after repairs worth 740 million drams, mayor Vardanyan says", { at: "2026-12-21T07:10:00Z", views: 400 }),
    post("ghost_ru", "Мост Мелконян в Гюмри открыли, 740 миллионов драмов ушли на ремонт, говорит Варданян", { at: "2026-12-21T05:00:00Z", views: 9000 }),
    post("delta_ru", "Сборная Армении по шахматам выиграла турнир в Тбилиси\nРешающую партию выиграл гроссмейстер Саргсян.", { at: "2026-12-21T09:00:00Z", views: 2500, reactions: [["🔥", 60]] }),
    post("UCaaaaaaaaaaaaaaaaaaaaaa", "Интервью с режиссёром: как снимали фильм о Севане", { platform: "youtube", id: "abcdefghijk", at: "2026-12-21T10:00:00Z", views: 7000, reactions: [] , metrics: { likes: 90, reposts: null, quotes: null, replies: null, views: 7000 } }),
  ];
  const subjects = ["Водоснабжение в районе Арабкир восстановили досрочно", "Цены на гречку снизились на рынках столицы", "Учёные измерили глубину озера Арпи", "В Дилижане открылась выставка молодых художников", "Парламент обсудит поправки в закон о связи", "Синоптики обещают снегопад в горах", "Полиция нашла пропавшего туриста", "Новый автобусный маршрут связал Аван и Зейтун", "Стартап показал приложение для слабовидящих", "Врачи провели редкую операцию в Ванадзоре"];
  subjects.forEach((s, i) => list.push(post(["alpha_ru", "delta_ru", "beta_hy", "gamma_en"][i % 4], `${s}\nПодробности станут известны позже, сообщили в пресс-службе номер ${i + 101}.`, { at: `2026-12-21T${String(10 + (i % 8)).padStart(2, "0")}:15:00Z`, views: 500 + i * 90 })));
  return list;
}
