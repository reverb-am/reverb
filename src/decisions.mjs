// Решения редактора: что скрыть, вернуть, не выносить на голосование, кого заблокировать.
// Бот в Cloudflare передаёт их роботу на GitHub, а тот записывает в data/. Робот чужим данным не верит и проверяет каждое.
import { isPostId } from "./links.mjs";

const RULES = {
  tweets: isPostId,
  authors: (v) => /^[\w-]{1,64}$/.test(v),
  polls: (v) => isPostId(v) || /^\d{4}-\d\d-\d\d$/.test(v) || /^https:\/\/t\.me\/\w{4,32}\/\d+$/.test(v),
  blocked: (v) => /^[0-9a-f]{20}$/.test(v),
};

/** Текст из запуска робота → проверенный список [{ list, value, on }]. */
export function parseDecisions(text) {
  const list = JSON.parse(text);
  if (!Array.isArray(list) || list.length > 50) throw new Error("Решения редактора: неверный список");
  for (const d of list) if (typeof d?.value !== "string" || typeof d.on !== "boolean" || !Object.hasOwn(RULES, d.list) || !RULES[d.list](d.value)) throw new Error("Решения редактора: неверная запись");
  return list.map(({ list: name, value, on }) => ({ list: name, value, on }));
}

/** Применяет решения к { hidden: {tweets, authors, polls}, blocked: Set }. Возвращает { changed, rebuild }. */
export function applyDecisions(store, decisions) {
  let changed = false;
  let rebuild = false;
  for (const { list, value, on } of decisions) {
    const has = list === "blocked" ? store.blocked.has(value) : store.hidden[list].includes(value);
    if (has === on) continue;
    changed = true;
    if (list === "blocked") { if (on) store.blocked.add(value); else store.blocked.delete(value); continue; }
    store.hidden[list] = on ? [...store.hidden[list], value] : store.hidden[list].filter((x) => x !== value);
    if (list !== "polls") rebuild = true;
  }
  return { changed, rebuild };
}
