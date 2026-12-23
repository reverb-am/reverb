// Автопроверка списка источников: существует ли аккаунт, так ли он называется,
// достаточно ли у него аудитории. Результат — data/accounts-report.json и таблица в студии.
//
// Статусы: ok — всё сходится; review — имя сходится, но аудитория маленькая (возможен тёзка);
//          mismatch — аккаунт называется иначе; missing — не найден или закрыт.
// В рейтинг попадают только «ok» (или аккаунты, где ты поставил confirmed: true).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../src/config.mjs";
import { createXClient } from "../src/provider/x.mjs";

const cfg = loadConfig();
const client = createXClient();
const minFollowers = cfg.sources.rules.trackedMinFollowers;

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Хотя бы одно значимое слово ожидаемого имени есть в имени или описании профиля. */
function nameMatches(expected, info) {
  const hay = ` ${norm(info.name)} ${norm(info.handle)} ${norm(info.description)} `;
  const words = norm(expected).split(" ").filter((w) => w.length >= 3);
  if (!words.length) return true;
  const hits = words.filter((w) => hay.includes(w));
  return hits.length >= Math.min(2, words.length);
}

const results = [];
for (const a of cfg.sources.accounts) {
  let row = { handle: a.handle, expected: a.name, group: a.group };
  try {
    const info = await client.userInfo(a.handle);
    if (!info) row.status = "missing";
    else {
      const match = nameMatches(a.name, info);
      row = {
        ...row,
        name: info.name,
        followers: info.followers,
        verified: info.verified,
        description: info.description.slice(0, 160),
        status: !match ? "mismatch" : info.followers < minFollowers ? "review" : "ok",
      };
    }
  } catch (e) {
    row.status = /404|not found/i.test(e.message) ? "missing" : "error";
    row.error = e.message.slice(0, 160);
  }
  if (a.confirmed && row.status !== "missing") row.status = "ok";
  results.push(row);
  const icon = { ok: "✓", review: "?", mismatch: "✗", missing: "✗", error: "!" }[row.status];
  console.log(`${icon} @${a.handle.padEnd(18)} ${row.status.padEnd(8)} ${row.name ?? ""} ${row.followers ?? ""}`);
}

mkdirSync(cfg.dataDir, { recursive: true });
writeFileSync(
  join(cfg.dataDir, "accounts-report.json"),
  JSON.stringify({ checkedAt: new Date().toISOString(), minFollowers, accounts: results }, null, 1)
);
const bad = results.filter((r) => r.status !== "ok").length;
console.log(`\nГотово: ${results.length - bad} в порядке, ${bad} требуют внимания. Отчёт — в студии.`);
