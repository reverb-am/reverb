// Ограниченный параллелизм и вежливые повторы для сетевых запросов.
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Как сборщик представляется сайтам, если в sources.config.mjs не задано другое: без имени проекта и почты. */
export const USER_AGENT = "Mozilla/5.0 (compatible; news-digest/1.0)";

/** С какого времени лента показывает записи. Самую старую не считаем: это может быть закреплённая. */
export function oldestOf(dates) {
  const times = dates.map((d) => Date.parse(d)).filter(Number.isFinite).sort((a, b) => a - b);
  return times.length ? times[Math.min(1, times.length - 1)] : null;
}

/** Выполняет work(item) не более чем по limit штук одновременно; порядок результатов сохраняется. */
export async function pool(items, limit, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await work(items[i], i);
      }
    })
  );
  return results;
}

/** Текст страницы с повторами при перегрузке; 404 и подобное не повторяем. retryAlso — временные ответы конкретной площадки. */
export async function fetchText(url, { fetchImpl = globalThis.fetch, headers = {}, attempts = 3, timeoutMs = 15000, pauseMs = 700, redirect = "follow", retryAlso = [] } = {}) {
  const temporary = (status) => status === 429 || status >= 500 || retryAlso.includes(status);
  let failure;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetchImpl(url, { headers, redirect, signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return await res.text();
      failure = new Error(`HTTP ${res.status}`);
      failure.status = res.status;
      if (!temporary(res.status)) throw failure;
      const retryAfter = Number(res.headers?.get?.("retry-after"));
      if (attempt < attempts) await sleep(Math.min(15000, retryAfter > 0 ? retryAfter * 1000 : pauseMs * 2 ** attempt));
    } catch (error) {
      if (error === failure && !temporary(failure.status)) throw error;
      failure = error;
      if (attempt < attempts && !error.status) await sleep(pauseMs * attempt);
    }
  }
  throw failure;
}
