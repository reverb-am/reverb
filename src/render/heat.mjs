// Шкала накала: десять волн расходятся от числа. Сколько волн горит — таков уровень; цвет только помогает.
import { html, raw, esc } from "../lib/html.mjs";
import { formatNumber } from "../lib/numbers.mjs";
import { formatDay, formatShortDay } from "../lib/dates.mjs";
import { leadOf } from "../data.mjs";
import { heatDrivers, heatOf, stageOf } from "../heat.mjs";
import { oneLine } from "../text.mjs";
import { extLink } from "../ui/story.mjs";
import { paths } from "./context.mjs";

const CX = 160;
const CY = 158;
const radius = (i) => 54 + i * 10.4;

export function heatWaves(ctx, level) {
  const waves = Array.from({ length: 10 }, (_, i) => {
    const r = radius(i);
    const on = i < level;
    return `<path class="${on ? `on s${stageOf(i + 1)}` : "off"}${i === level - 1 ? " edge" : ""}" style="--i:${i}" d="M${CX - r} ${CY}A${r} ${r} 0 0 1 ${CX + r} ${CY}"/>`;
  }).join("");
  const label = ctx.t("heatAria", { n: level, word: ctx.t(`heat${stageOf(level)}`) });
  return raw(`<svg class="waves${level >= 7 ? " hot" : ""}" viewBox="0 0 320 180" role="img" aria-label="${esc(label)}">${waves}<text class="waves-n" x="${CX}" y="${CY}" text-anchor="middle">${level}</text><text class="waves-end" x="${CX + radius(0)}" y="176" text-anchor="middle">1</text><text class="waves-end" x="${CX + radius(9)}" y="176" text-anchor="middle">10</text></svg>`);
}

const heatOfDay = (day) => heatOf(day?.stats?.pulse);

function drivers(ctx, day) {
  const list = heatDrivers(day);
  if (!list.length) return "";
  return html`<div class="heat-why"><h3>${ctx.t("heatWhy")}</h3><ol>${list.map(({ story }) => {
    const p = leadOf(day, story, ctx.lang);
    const page = ctx.ui.pageHref(p);
    return html`<li${p.lang && p.lang !== "und" ? raw(` lang="${esc(p.lang)}"`) : ""}><a ${page ? raw(`href="${esc(page)}"`) : extLink(p.url)}>${oneLine(p.text, 82)}</a></li>`;
  })}</ol></div>`;
}

/** Сравнение с предыдущим днём: «вчера было 5». */
function change(ctx, day, days) {
  const before = days.find((d) => d.date < day.date && heatOfDay(d));
  const level = heatOfDay(before)?.level;
  return level ? ctx.t("heatBefore", { date: formatDay(before.date, ctx.lang, { year: false }), n: level }) : "";
}

/** Небольшая шкала для главной и страницы дня. */
export function heatStrip(ctx, day, days) {
  const heat = heatOfDay(day);
  if (!heat) return "";
  return html`<section class="heat strip" aria-labelledby="heat-title"><a class="heat-dial" href="${ctx.href(paths.resonance(ctx.lang))}#heat">${heatWaves(ctx, heat.level)}</a>
    <div class="heat-text"><h2 id="heat-title">${ctx.t(day.live ? "heatNow" : "heatDay")}: <b class="s${stageOf(heat.level)}">${ctx.t(`heat${stageOf(heat.level)}`)}</b></h2><p class="hint">${change(ctx, day, days)}</p>${drivers(ctx, day)}</div></section>`;
}

/** Полная шкала: из чего сложилась и как менялась. */
export function heatPanel(ctx, day, days) {
  const heat = heatOfDay(day);
  if (!heat) return "";
  const L = ctx.lang;
  const unit = (key, v) => (key === "activity" ? formatNumber(v, L) : `${formatNumber(v, L)}%`);
  const history = [...days.filter((d) => heatOfDay(d) && d.date !== day.date).slice(0, 13).reverse(), day].map((d) => ({ day: d, level: heatOfDay(d).level }));
  const top = Math.max(...history.map((h) => h.level));
  // Второй якорь — с датой: на него ведёт вечерний пост в канале.
  return html`<section class="heat full" id="heat" aria-labelledby="heat-title"><span id="heat-${day.date}"></span>
  <div class="heat-main"><div class="heat-dial">${heatWaves(ctx, heat.level)}</div>
    <div class="heat-text"><h2 id="heat-title">${ctx.t(day.live ? "heatNow" : "heatDay")}: <b class="s${stageOf(heat.level)}">${ctx.t(`heat${stageOf(heat.level)}`)}</b></h2><p class="hint">${change(ctx, day, days)}</p>${drivers(ctx, day)}</div></div>
  <div class="heat-more">
    <div><h3>${ctx.t("heatParts")}</h3><ul class="heat-parts">${heat.parts.map((p) => html`<li><span>${ctx.t(`heat_${p.key}`)}</span><b>${unit(p.key, p.value)}</b><span class="heat-meter" aria-hidden="true"><i style="--w:${(p.share * 100).toFixed(0)}%"></i></span><small>${ctx.t("heatUsual", { n: unit(p.key, p.usual) })}</small></li>`)}</ul></div>
    ${history.length > 2 ? html`<div><h3>${ctx.t("heatHistory")}</h3><ol class="heat-days">${history.map((h) => { const text = `${formatDay(h.day.date, L, { year: false })}: ${ctx.t("heatAria", { n: h.level, word: ctx.t(`heat${stageOf(h.level)}`) })}`; const now = h.day === day; return html`<li${now ? raw(' class="now"') : ""}><a href="${ctx.href(h.day.live ? paths.home(L) : paths.day(L, h.day.date))}" title="${text}" aria-label="${text}"><span class="heat-col">${now || h.level === top ? html`<b>${h.level}</b>` : ""}<i class="s${stageOf(h.level)}" style="--h:${h.level * 10}%"></i></span><small>${history.length < 7 ? formatShortDay(h.day.date, L) : Number(h.day.date.slice(8))}</small></a></li>`; })}</ol></div>` : ""}
  </div>
  <p class="hint heat-note">${ctx.t("heatNote", { reactions: formatNumber(day.stats.pulse.reactions, L) })}</p>
</section>`;
}

/** Строка для утренних текстов: «Накал дня: 8 из 10 — горячо». */
export function heatLine(t, lang, day) {
  const heat = heatOfDay(day);
  return heat ? t(lang, "heatLine", { n: heat.level, word: t(lang, `heat${stageOf(heat.level)}`).toLocaleLowerCase(lang) }) : "";
}
