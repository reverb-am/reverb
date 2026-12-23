// Собираем модули браузера в один файл без внешних инструментов: порядок — по зависимостям,
// import/export убираем, одинаковые имена верхнего уровня считаем ошибкой.
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

export function bundle(entry) {
  const done = new Map();
  const order = [];
  const visit = (file, trail = []) => {
    if (done.has(file)) return;
    if (trail.includes(file)) throw new Error(`Круговая зависимость: ${[...trail, file].join(" → ")}`);
    const source = readFileSync(file, "utf8");
    if (/^\s*import\s[^;]*\sas\s/m.test(source) || /^\s*export\s+default/m.test(source)) throw new Error(`${file}: переименования и default в модулях браузера не поддерживаются`);
    for (const m of source.matchAll(/^import\s*\{[^}]*\}\s*from\s*["']([^"']+)["'];?/gm)) visit(resolve(dirname(file), m[1]), [...trail, file]);
    done.set(file, source);
    order.push(file);
  };
  visit(resolve(entry));
  const names = new Map();
  const parts = order.map((file) => {
    const code = done.get(file).replace(/^import\s*\{[^}]*\}\s*from\s*["'][^"']+["'];?\s*$/gm, "").replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|class)\b)/gm, "").replace(/^export\s*\{[^}]*\};?\s*$/gm, "");
    for (const m of code.matchAll(/^(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/gm)) {
      if (names.has(m[1])) throw new Error(`Имя ${m[1]} объявлено дважды: ${names.get(m[1])} и ${file}`);
      names.set(m[1], file);
    }
    return `// ${relative(process.cwd(), file)}\n${code.trim()}`;
  });
  return `(() => {\n"use strict";\n${parts.join("\n\n")}\n})();\n`;
}
