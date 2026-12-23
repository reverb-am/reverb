// Фильтры ленты и порядок сюжетов. Общий код браузера и сборки.
export const TOPIC_IDS = ["politics", "world", "incidents", "society", "economy", "technology", "culture", "sport", "environment", "other"];
export const PLATFORMS = ["telegram", "youtube", "web", "facebook", "x", "threads"];
export const EMPTY = Object.freeze({ topics: [], platforms: [], language: "", sort: "popular", query: "", name: "", source: "" });
export function readFilters(search = "") {
  const p = new URLSearchParams(search);
  const list = (key, allowed) => [...new Set((p.get(key) || "").split(",").filter((t) => allowed.includes(t)))].sort();
  return {
    topics: list("topics", TOPIC_IDS),
    platforms: list("platforms", PLATFORMS),
    language: ["hy", "ru", "en"].includes(p.get("language")) ? p.get("language") : "",
    sort: p.get("sort") === "latest" ? "latest" : "popular",
    query: (p.get("q") || "").trim().slice(0, 200),
    name: /^[*a-z]{3,24}$/.test(p.get("name") || "") ? p.get("name") : "",
    source: /^[a-z0-9]{1,30}$/.test(p.get("source") || "") ? p.get("source") : "",
  };
}
export function filterSearch(filters) {
  const p = new URLSearchParams();
  if (filters.topics.length) p.set("topics", [...filters.topics].sort().join(","));
  if (filters.platforms.length) p.set("platforms", [...filters.platforms].sort().join(","));
  if (filters.language) p.set("language", filters.language);
  if (filters.sort === "latest") p.set("sort", "latest");
  if (filters.name) p.set("name", filters.name);
  if (filters.source) p.set("source", filters.source);
  if (filters.query) p.set("q", filters.query);
  return p.toString();
}
/**
 * Порядок ленты: по баллам, но с разнообразием. На каждой странице не больше cap сюжетов одного
 * издателя и не больше focusCap сюжетов об одном человеке или событии-имени.
 * Отложенные не пропадают, а переходят на следующую страницу.
 */
export function arrange(items, { org, focus = () => null, page = 25, cap = 2, focusCap = 3 }) {
  const out = [];
  let queue = [...items];
  while (queue.length) {
    const orgs = new Map();
    const topics = new Map();
    const later = [];
    let taken = 0;
    for (const item of queue) {
      const o = org(item);
      const f = focus(item);
      if (taken < page && (orgs.get(o) || 0) < cap && (!f || (topics.get(f) || 0) < focusCap)) {
        orgs.set(o, (orgs.get(o) || 0) + 1);
        if (f) topics.set(f, (topics.get(f) || 0) + 1);
        out.push(item);
        taken++;
      } else later.push(item);
    }
    // Остались сюжеты одного издателя или об одном человеке (например, поиск) — показываем подряд.
    if (taken < page) return out.concat(later);
    queue = later;
  }
  return out;
}
