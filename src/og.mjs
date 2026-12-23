// Картинки для соцсетей (1200×630): лента дня и отдельный сюжет.
// Их видно, когда ссылку вставляют в Telegram, Facebook или X.
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.mjs";
import { leadOf } from "./data.mjs";
import { heatOf, stageOf } from "./heat.mjs";
import { titleDay, ymdIn } from "./lib/dates.mjs";
import { t } from "./i18n.mjs";
import { oneLine } from "./text.mjs";
import { nameOf, sourcesCount, voicesOf } from "./ui/story.mjs";

const C = { ground: "#FFFFFF", ink: "#171719", ink2: "#3D3D44", muted: "#5F5F68", rule: "#E3E3E8", accent: "#0063B8", dot: "#6E6E78" };
const SANS = "SansLat, SansCyr, SansArm";

let fontsCache;
function fonts() {
  fontsCache ||= [
    ["SansLat", "@fontsource/noto-sans", "noto-sans-latin-400-normal.woff", 400], ["SansLat", "@fontsource/noto-sans", "noto-sans-latin-700-normal.woff", 700],
    ["SansCyr", "@fontsource/noto-sans", "noto-sans-cyrillic-400-normal.woff", 400], ["SansCyr", "@fontsource/noto-sans", "noto-sans-cyrillic-700-normal.woff", 700],
    ["SansArm", "@fontsource/noto-sans-armenian", "noto-sans-armenian-armenian-400-normal.woff", 400], ["SansArm", "@fontsource/noto-sans-armenian", "noto-sans-armenian-armenian-700-normal.woff", 700],
  ].map(([name, pkg, file, weight]) => ({ name, data: readFileSync(join(ROOT, "node_modules", pkg, "files", file)), weight, style: "normal" }));
  return fontsCache;
}

/** Символы, которых нет в шрифтах (эмодзи и т. п.), убираем, чтобы не было «квадратиков». */
export const cleanText = (s, fallback = "") => String(s || "").replace(/[^ -ɏ̀-ͯЀ-ӿ԰-֏‐-‧‰-⁞№·×]/gu, "").replace(/\s+/g, " ").trim() || fallback;

const h = (style, ...children) => ({ type: "div", props: { style: { display: "flex", fontFamily: SANS, ...style }, children: children.flat().filter((c) => c !== null && c !== undefined && c !== false) } });
async function render(tree) {
  const svg = await satori(tree, { width: 1200, height: 630, fonts: fonts() });
  // Текст уже превращён в контуры. Без этой настройки библиотека на каждой карточке читает все шрифты системы.
  return new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, font: { loadSystemFonts: false } }).render().asPng();
}

let markCache;
function mark(size) {
  markCache ||= `data:image/png;base64,${readFileSync(join(ROOT, "assets/brand/reverb-mark.png")).toString("base64")}`;
  return { type: "img", props: { src: markCache, width: size, height: size, style: { borderRadius: Math.round(size / 4) } } };
}
const top = (cfg, lang, right) => h({ alignItems: "center", gap: 14 }, mark(46), h({ fontWeight: 700, fontSize: 32, color: C.ink, letterSpacing: -1 }, cfg.site.brand[lang]), h({ marginLeft: "auto", fontSize: 24, color: C.muted }, cleanText(right)));
const page = (...children) => h({ width: 1200, height: 630, background: C.ground, padding: "48px 60px 44px", flexDirection: "column" }, ...children);

/** Линия эха, как на сайте: точка — очередной источник, первая отмечена. */
function echo(voices, width) {
  const times = voices.map((v) => Date.parse(v.at));
  const span = Math.max(1, times.at(-1) - times[0]);
  const at = (time) => ((time - times[0]) / span) * (width - 24);
  return h({ position: "relative", width, height: 28 },
    h({ position: "absolute", left: 12, right: 12, top: 13, height: 2, background: C.rule }),
    times.slice(1, 60).map((time) => h({ position: "absolute", left: at(time) + 5, top: 7, width: 14, height: 14, borderRadius: 7, background: C.dot, opacity: 0.7 })),
    h({ position: "absolute", left: 0, top: 2, width: 24, height: 24, borderRadius: 12, border: `3px solid ${C.accent}`, background: C.ground, alignItems: "center", justifyContent: "center" }, h({ width: 10, height: 10, borderRadius: 5, background: C.accent })));
}

/** Накал дня: десять столбиков, горит столько, каков уровень. */
const WARM = ["#EF9A72", "#E5764A", "#CF5426", "#A83A14", "#7A250A"];
function dial(day, lang) {
  const heat = heatOf(day.stats?.pulse);
  if (!heat) return null;
  return h({ alignItems: "center", gap: 18 },
    h({ fontSize: 26, color: C.ink2 }, cleanText(t(lang, "heatLine", { n: heat.level, word: t(lang, `heat${stageOf(heat.level)}`).toLocaleLowerCase(lang) }))),
    h({ alignItems: "flex-end", gap: 5 }, Array.from({ length: 10 }, (_, i) => h({ width: 9, height: 14 + i * 4, borderRadius: 4, background: i < heat.level ? WARM[stageOf(i + 1)] : C.rule }))));
}

/** Лента дня: дата и четыре главных сюжета. */
export function dayCard(cfg, day, lang) {
  const rows = day.stories.slice(0, 4).map((s, i) => {
    const p = leadOf(day, s, lang);
    return h({ alignItems: "flex-start", gap: 22, paddingTop: 15, paddingBottom: 15, borderTop: `1px solid ${C.rule}` },
      h({ width: 26, fontWeight: 700, fontSize: 26, color: C.accent }, String(i + 1)),
      h({ flex: 1, fontWeight: 700, fontSize: 27, lineHeight: 1.3, color: C.ink }, cleanText(oneLine(p.text, 112))),
      h({ width: 200, justifyContent: "flex-end", paddingTop: 4, fontSize: 21, color: C.muted }, cleanText(s.sources > 1 ? sourcesCount(lang, s.sources) : nameOf(p.author, lang).slice(0, 18))));
  });
  return render(page(top(cfg, lang, t(lang, day.live ? "live" : "dayTitle")),
    h({ marginTop: 22, marginBottom: 18, alignItems: "center", justifyContent: "space-between" },
      h({ fontWeight: 700, fontSize: 58, lineHeight: 1.1, letterSpacing: -2, color: C.ink }, cleanText(titleDay(day.date, lang))), dial(day, lang)),
    h({ flexDirection: "column" }, rows)));
}

/** Сюжет: заголовок, источник и линия эха. */
export function storyCardImage(cfg, day, story, post, lang) {
  const voices = voicesOf(day, story);
  const title = cleanText(oneLine(post.text, 190), nameOf(post.author, lang));
  const size = title.length > 130 ? 42 : title.length > 80 ? 50 : 60;
  return render(page(top(cfg, lang, titleDay(ymdIn(cfg.site.timeZone, post.createdAt), lang)),
    h({ marginTop: 44, fontSize: 28, color: C.ink2 }, cleanText(nameOf(post.author, lang), post.author.handle).slice(0, 44)),
    h({ marginTop: 14, fontWeight: 700, fontSize: size, lineHeight: 1.24, letterSpacing: -1.2, color: C.ink }, title),
    h({ marginTop: "auto", alignItems: "center", gap: 28 },
      voices.length > 1 ? [h({ fontWeight: 700, fontSize: 28, color: C.ink }, sourcesCount(lang, voices.length)), echo(voices, 760)] : h({ fontSize: 24, color: C.muted }, cfg.address))));
}

/** Мнение: фраза, кто сказал и вопрос к читателю. */
export function opinionCardImage(cfg, post, { who, quote, ask, yes, no }, lang) {
  const text = cleanText(quote);
  const size = text.length > 150 ? 40 : text.length > 95 ? 48 : 58;
  const pill = (label) => h({ padding: "12px 34px", borderRadius: 40, border: `3px solid ${C.accent}`, fontWeight: 700, fontSize: 30, color: C.accent }, cleanText(label));
  return render(page(top(cfg, lang, titleDay(ymdIn(cfg.site.timeZone, post.createdAt), lang)),
    h({ marginTop: 42, fontWeight: 700, fontSize: size, lineHeight: 1.26, letterSpacing: -1, color: C.ink }, text),
    h({ marginTop: 24, fontSize: 32, color: C.ink2 }, cleanText(who)),
    h({ marginTop: "auto", alignItems: "center", gap: 20 }, h({ marginRight: 12, fontSize: 28, color: C.muted }, cleanText(ask)), pill(yes), pill(no))));
}

/** Запасная картинка для остальных страниц. */
export const defaultCard = (cfg, lang) => render(page(top(cfg, lang, cfg.address),
  h({ flexGrow: 1, alignItems: "center", gap: 56 }, mark(260), h({ flex: 1, fontWeight: 700, fontSize: 56, lineHeight: 1.16, letterSpacing: -1.5, color: C.ink }, cleanText(t(lang, "tagline"))))));
