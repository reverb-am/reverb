// Запись данных. Файл сначала пишется рядом, потом переименовывается: оборванная запись не портит выпуск.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { isYmd } from "./lib/dates.mjs";

export function readJson(file, fallback) {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw new Error(`Не удалось прочитать JSON: ${file}`, { cause: error });
  }
}

export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, JSON.stringify(value), { flag: "wx" });
    renameSync(temp, file);
  } finally { rmSync(temp, { force: true }); }
  return file;
}

const valid = (day) => {
  if (!isYmd(day.date) || !day.stories?.length) throw new Error("Нельзя сохранить пустой выпуск или неверную дату");
};

/** Уже сохранённый выпуск заметно полнее нового? YouTube и сайты отдают только свежее, поэтому поздний сбор беднее. */
export const isFuller = (known, day) => (known?.stats?.candidates || 0) > (day.stats?.candidates || 0) * 1.05;

/** Итоговый выпуск дня. Неполный повторный сбор не заменяет полный. */
export function saveDay(dataDir, day) {
  valid(day);
  const file = join(dataDir, "days", `${day.date}.json`);
  const previous = readJson(file, null);
  if (previous && day.stats?.partial && !previous.stats?.partial) {
    throw new Error(`Неполный повторный сбор за ${day.date}: предыдущий полный выпуск сохранён`);
  }
  return writeJson(file, day);
}

/** Лента «сейчас» — последние сутки, перезаписывается при каждом обновлении. */
export function saveLive(dataDir, day) {
  valid(day);
  return writeJson(join(dataDir, "live.json"), day);
}

export const loadProfiles = (dataDir) => readJson(join(dataDir, "profiles.json"), {});
export const saveProfiles = (dataDir, profiles) => writeJson(join(dataDir, "profiles.json"), Object.fromEntries(Object.entries(profiles).sort(([a], [b]) => a.localeCompare(b))));

/**
 * Какие страницы постов уже могли быть отправлены людьми. Лента «сейчас» меняется каждые два часа,
 * но ссылка, которой поделились утром, должна открываться и вечером, и через месяц.
 */
export const loadPages = (dataDir) => readJson(join(dataDir, "pages.json"), {});
export function rememberPages(dataDir, entries, keepFrom) {
  const pages = loadPages(dataDir);
  for (const [date, id] of entries) (pages[date] ||= []).includes(id) || pages[date].push(id);
  for (const date of Object.keys(pages)) if (date < keepFrom) delete pages[date];
  return writeJson(join(dataDir, "pages.json"), pages);
}
