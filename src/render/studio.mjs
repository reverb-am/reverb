// Студия редактора (по-русски, закрыта от поиска): утренние тексты, состояние сбора, источники, чек-лист.
import { html, raw } from "../lib/html.mjs";
import { LANG_NAMES } from "../i18n.mjs";
import { leadOf } from "../data.mjs";
import { telegramPost, xIntent, xLength, xPost } from "../digest.mjs";
import { formatDay, formatTime } from "../lib/dates.mjs";
import { formatNumber } from "../lib/numbers.mjs";
import { oneLine } from "../text.mjs";
import { icon, nameOf, sourcesCount } from "../ui/story.mjs";
import { paths } from "./context.mjs";

const STYLE = raw(`<style>
.studio h2{margin-top:44px}.studio .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-top:14px}
.studio textarea{width:100%;min-height:190px;margin-top:6px;padding:12px;border:1px solid var(--rule);border-radius:10px;background:var(--field);color:var(--ink);font:.875rem/1.5 var(--font);resize:vertical}
.studio .row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}.studio dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 18px;margin:12px 0 0}
.studio dt{color:var(--muted)}.studio dd{margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.studio code{padding:1px 6px;border-radius:5px;background:var(--card);font-size:.875em}
.studio li{padding:5px 0;overflow-wrap:anywhere}@media(max-width:480px){.studio dl{grid-template-columns:minmax(0,1fr);gap:2px}.studio dd{margin-bottom:8px}}.studio .todo::before{content:"○ ";color:var(--muted)}.studio .done::before{content:"✓ ";color:var(--accent)}
.studio [data-state="ok"]::after{content:" — скопировано"}.studio [data-state="fail"]::after{content:" — не вышло"}
</style>`);

function checklist(cfg, { connected, days }) {
  const s = cfg.site;
  const has = (p) => connected.includes(p);
  return [
    [days.length >= 7, `Накоплено завершённых дней: ${days.length}`, "Семь подряд — признак, что робот работает устойчиво"],
    [Boolean(s.repo), "Проект на GitHub", "Запуск: npm run bootstrap (нужен один токен GitHub)"],
    [Boolean(s.social.telegramBot), `Бот для обращений${s.social.telegramBot ? `: @${s.social.telegramBot}` : ""}`, "Создай бота и впиши имя в social.telegramBot. Проверка: npm run bot:check"],
    [!/github\.io|pages\.dev/.test(cfg.siteUrl), `Адрес сайта: ${cfg.address}`, "Свой домен необязателен: бесплатный адрес тоже работает"],
    [Boolean(s.social.telegramChannel), "Свой Telegram-канал", "Создай канал и впиши имя в social.telegramChannel: туда уходит утренняя пятёрка"],
    [Boolean(s.analytics.cloudflareToken), "Статистика посещений", "Cloudflare Web Analytics → токен в analytics.cloudflareToken"],
    [has("facebook"), "Facebook подключён", "Необязательно. Ключ APIFY_TOKEN — страницы уже в списке источников"],
    [has("x"), "X подключён", "Необязательно. Ключ SOCIALDATA_API_KEY, затем npm run verify-accounts"],
    [Boolean(s.monetization.feedAd || s.monetization.sponsor), "Рекламное место продано", "Прямой рекламодатель: monetization.feedAd или sponsor"],
  ];
}

export function studioPage(ctx, data) {
  const { latest, live, connected } = data;
  const cfg = ctx.cfg;
  const tz = cfg.site.timeZone;
  const s = (live || latest).stats || {};
  const failures = s.failures || [];
  const edit = cfg.site.repo ? (file) => `https://github.com/${cfg.site.repo}/edit/main/${file}` : null;
  const plain = (lang) => telegramPost(cfg, latest, lang).replace(/<a href="([^"]+)">([^<]+)<\/a>/g, "$2 — $1").replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return {
    title: `Студия · ${cfg.site.brand.ru}`, description: "", active: "",
    body: () => html`${STYLE}<div class="page wide studio">
  <header class="page-head"><h1>Студия</h1><p>Служебная страница: в поиске её нет, но по прямой ссылке она открыта. Секретов здесь не бывает.</p></header>

  <h2>Сбор</h2>
  <dl><dt>Итоги дня</dt><dd>${formatDay(latest.date, "ru")}, ${sourcesCount("ru", latest.stats?.sources?.ok || 0)}, сюжетов ${formatNumber(latest.stats?.storiesTotal || latest.stories.length, "ru")}</dd>
  ${live ? html`<dt>Лента «сейчас»</dt><dd>обновлена ${formatDay(ctx.dateOf({ createdAt: live.generatedAt }), "ru", { year: false })} в ${formatTime(live.generatedAt, "ru", tz)}</dd>` : ""}
  <dt>Площадки</dt><dd>${connected.join(", ")}</dd>
  <dt>Расходы</dt><dd>${s.estCostUsd ? `≈ $${s.estCostUsd.toFixed(2)} за сбор, прогноз $${s.projectedMonthUsd} в месяц` : "$0 — платные площадки не подключены"}</dd>
  <dt>Отсеяно рекламы</dt><dd>${formatNumber(s.dropped?.ads || 0, "ru")}</dd>
  <dt>Не ответили</dt><dd>${failures.length ? failures.map((f) => `${f.key} (${f.error})`).join(", ") : "все ответили"}</dd></dl>

  <h2>Утренние тексты</h2><p>Итоги за ${formatDay(latest.date, "ru")}. «Открыть в X» готовит пост — опубликовать его решаешь ты.</p>
  <div class="grid">${cfg.site.languages.map((lang) => { const x = xPost(cfg, latest, lang); return html`<section><b>${LANG_NAMES[lang].full} · X, ${xLength(x)} из 280</b><textarea id="x-${lang}" spellcheck="false" aria-label="Пост для X, ${LANG_NAMES[lang].full}">${x}</textarea><div class="row"><a class="btn strong" href="${xIntent(x)}" target="_blank" rel="noopener">${icon("x")}Открыть в X</a><button class="btn" type="button" data-copy-from="x-${lang}">${icon("copy")}Копировать</button></div></section>`; })}
  ${cfg.site.languages.map((lang) => html`<section><b>${LANG_NAMES[lang].full} · Telegram</b><textarea id="tg-${lang}" spellcheck="false" aria-label="Пост для Telegram, ${LANG_NAMES[lang].full}">${plain(lang)}</textarea><div class="row"><button class="btn" type="button" data-copy-from="tg-${lang}">${icon("copy")}Копировать</button></div></section>`)}</div>

  <h2>Кому написать</h2><p>Источники верхней десятки охотно делятся своим местом. Ссылка ведёт на страницу сюжета с их постом.</p>
  <ol>${latest.stories.slice(0, 10).map((story) => { const p = leadOf(latest, story, "ru"); return html`<li><b>${nameOf(p.author, "ru")}</b> — <a href="${ctx.href(paths.entry("ru", ctx.dateOf(p), p.id))}">${oneLine(p.text, 100)}</a></li>`; })}</ol>

  <h2>Скрыть пост или источник</h2>
  <p>Быстрее всего — прислать ссылку на пост своему боту и нажать «Скрыть». Или добавь в <code>data/hidden.json</code> номер поста (последняя часть адреса страницы, например <code>tg_канал_123</code>) в <code>tweets</code> или имя канала в <code>authors</code>. Действует сразу на все дни.${edit ? html` <a href="${edit("data/hidden.json")}" target="_blank" rel="noopener">Открыть на GitHub</a>` : ""}</p>
  <p>Источники: <code>sources.config.mjs</code>${edit ? html` — <a href="${edit("sources.config.mjs")}" target="_blank" rel="noopener">открыть на GitHub</a>` : ""}. Список для читателей: <a href="${ctx.href(paths.sources("ru"))}">страница «Источники»</a>.</p>

  <h2>Чек-лист</h2>
  <ul>${checklist(cfg, data).map(([ok, title, hint]) => html`<li class="${ok ? "done" : "todo"}">${title}${ok ? "" : html` <span class="hint">— ${hint}</span>`}</li>`)}</ul>
</div>`,
  };
}
