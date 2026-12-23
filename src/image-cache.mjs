import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export async function cachedImage(dir, inputs, render) {
  const key = createHash("sha256").update(JSON.stringify(inputs)).digest("hex");
  const name = `${key}.png`;
  const path = join(dir, name);
  try { return { png: readFileSync(path), hit: true, name }; } catch (error) { if (error.code !== "ENOENT") throw error; }
  const png = await render();
  mkdirSync(dir, { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, png);
  renameSync(temporary, path);
  return { png, hit: false, name };
}

/** Кэш переходит от запуска к запуску. Картинки, которые этой сборке не понадобились, убираем: иначе он растёт без конца. */
export function dropUnused(dir, used) {
  for (const name of readdirSync(dir)) if (name.endsWith(".png") && !used.has(name)) rmSync(join(dir, name), { force: true });
}
