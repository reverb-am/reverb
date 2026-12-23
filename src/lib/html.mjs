// Маленький безопасный шаблонизатор: всё, что подставляется в html`...`,
// экранируется автоматически. Готовый HTML помечается через raw().

const RAW = Symbol("raw");

export const raw = (s) => ({ [RAW]: true, s: String(s ?? "") });

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

function render(v) {
  if (v == null || v === false || v === true) return "";
  if (Array.isArray(v)) return v.map(render).join("");
  if (typeof v === "object" && v[RAW]) return v.s;
  return esc(v);
}

export function html(strings, ...values) {
  let out = "";
  for (let i = 0; i < strings.length; i++) {
    out += strings[i];
    if (i < values.length) out += render(values[i]);
  }
  return raw(out);
}

export const toString = (v) => render(v);

// Атрибут class из массива/объекта условий.
export function cx(...parts) {
  return parts
    .flatMap((p) =>
      typeof p === "object" && p && !Array.isArray(p)
        ? Object.entries(p).filter(([, on]) => on).map(([k]) => k)
        : p
    )
    .filter(Boolean)
    .join(" ");
}
