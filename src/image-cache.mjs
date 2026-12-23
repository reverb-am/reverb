import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export async function cachedImage(dir, inputs, render) {
  const key = createHash("sha256").update(JSON.stringify(inputs)).digest("hex");
  const path = join(dir, `${key}.png`);
  try { return { png: readFileSync(path), hit: true }; } catch (error) { if (error.code !== "ENOENT") throw error; }
  const png = await render();
  mkdirSync(dir, { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, png);
  renameSync(temporary, path);
  return { png, hit: false };
}
