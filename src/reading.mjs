// Размер текста относительно стандартного оформления; общие значения для HTML и браузера.
export const TEXT_SIZES = Object.freeze(Array.from({ length: 10 }, (_, i) => 80 + i * 10));

export function normalizeTextSize(value) {
  const text = String(value ?? "");
  if (text === "180") return 170; // Сохранённое значение прежней шкалы.
  return /^(80|90|1[0-7]0)$/.test(text) ? Number(text) : 100;
}
