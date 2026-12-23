// RSS (главные сюжеты последнего завершённого дня), sitemap.xml, robots.txt, ads.txt.
import { esc } from "../lib/html.mjs";
import { t } from "../i18n.mjs";
import { leadOf } from "../data.mjs";
import { oneLine, splitHeadline } from "../text.mjs";
import { nameOf, sourcesCount } from "../ui/story.mjs";
import { ymdIn } from "../lib/dates.mjs";
import { paths } from "./context.mjs";

export function rss(cfg, day, lang, hasPage) {
  const { site, siteUrl } = cfg;
  const items = (day?.stories || []).slice(0, site.topN).map((s) => {
    const p = leadOf(day, s, lang);
    const url = hasPage(lang, p.id) ? siteUrl + paths.entry(lang, ymdIn(site.timeZone, p.createdAt), p.id) : p.url;
    const about = `${nameOf(p.author, lang)}${s.sources > 1 ? ` · ${sourcesCount(lang, s.sources)}` : ""}. ${splitHeadline(p.text).body.replace(/\s+/g, " ").slice(0, 280)}`;
    return `<item><title>${esc(oneLine(p.text, 160))}</title><link>${esc(url)}</link><guid isPermaLink="false">${esc(`${day.date}/${p.id}`)}</guid><pubDate>${new Date(p.createdAt).toUTCString()}</pubDate><description>${esc(about)}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${esc(site.brand[lang])}</title><link>${esc(siteUrl + paths.home(lang))}</link><description>${esc(t(lang, "tagline"))}</description><language>${lang}</language>
${items.join("\n")}
</channel></rss>
`;
}

/** groups: [{ byLang: { hy: путь, ru: …, en: … }, lastmod? }] */
export function sitemap(cfg, groups) {
  const urls = groups.flatMap((g) => Object.entries(g.byLang).map(([, path]) => {
    const alts = Object.entries(g.byLang).map(([l, p]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(cfg.siteUrl + p)}"/>`).join("");
    return `<url><loc>${esc(cfg.siteUrl + path)}</loc>${g.lastmod ? `<lastmod>${g.lastmod}</lastmod>` : ""}${alts}</url>`;
  }));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

// Адрес студии в robots.txt не пишем: это открытый файл, он бы его и выдал. Страница закрыта через noindex.
export const robots = (cfg) => `User-agent: *\nAllow: /\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`;

export function adsTxt(cfg) {
  const a = cfg.site.monetization.adsense;
  return a.enabled && a.client ? `google.com, ${a.client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n` : null;
}
