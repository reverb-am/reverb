// Что скрыто с сайта: data/hidden.json. Правят его и бот, и человек прямо на GitHub.
//   tweets  — номера постов;
//   authors — имена каналов или id издателей: скрываются все их посты;
//   polls   — что не выносить на голосование: номера постов, дни ГГГГ-ММ-ДД без опроса, адреса опросов, чьи итоги не показываем.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "./day-store.mjs";
import { sameQuote } from "./polls.mjs";

const LISTS = ["tweets", "authors", "polls"];
const tidyList = (list) => [...new Set((list || []).map(String))];

export function readHidden(dataDir) {
  const saved = readJson(join(dataDir, "hidden.json"), {});
  return Object.fromEntries(LISTS.map((key) => [key, tidyList(saved[key])]));
}
/** Каждый пункт — на своей строке: так правку видно в истории, и её удобно отменить руками. */
export function saveHidden(dataDir, hidden) {
  const file = join(dataDir, "hidden.json");
  const text = `${JSON.stringify(Object.fromEntries(LISTS.map((key) => [key, tidyList(hidden[key])])), null, 2)}\n`;
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

/** Скрыт ли пост. day — сохранённый выпуск (авторы — отдельным списком), hidden — из loadHidden. */
export function isHidden(post, day, hidden) {
  const a = day.authors[post.author];
  return hidden.tweets.has(post.id) || hidden.authors.has(a.handle.toLowerCase()) || Boolean(a.org && hidden.authors.has(a.org));
}

/** Опросы по словам из скрытых постов: их итоги тоже убираем. */
export function hiddenPolls(polls, days, hidden) {
  const quotes = days.flatMap((day) => Object.values(day.posts).filter((p) => p.opinion && isHidden(p, day, hidden)).map((p) => p.opinion.quote));
  return polls.filter((p) => hidden.polls.has(p.url) || quotes.some((q) => sameQuote(q, p.quote)));
}

/** Репозиторий открыт, поэтому из сохранённых дней убираем и сам текст скрытого поста. true — если что-то изменилось. */
export function wipeHidden(day, hidden) {
  let changed = false;
  for (const p of Object.values(day.posts)) {
    if (!isHidden(p, day, hidden) || (!p.text && !p.opinion && !p.media?.length)) continue;
    p.text = "";
    p.media = [];
    delete p.opinion;
    changed = true;
  }
  return changed;
}
