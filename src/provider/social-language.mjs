/** Язык поста по письменности. Смотрим на начало: его видит читатель, а дальше бывает перевод на другой язык. */
export function detectLanguage(text) {
  const s = String(text || "").replace(/https?:\/\/\S+|[@#][\p{L}\d_]+/gu, "").trim().slice(0, 300);
  const counts = [["hy", (s.match(/[\u0530-\u058F]/gu) || []).length], ["ru", (s.match(/[\u0400-\u04FF]/gu) || []).length], ["en", (s.match(/[A-Za-z]/gu) || []).length]];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] ? counts[0][0] : "und";
}

export const metricNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
