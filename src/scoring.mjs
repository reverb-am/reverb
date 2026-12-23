// Рейтинг reverb. Одна формула для всех, каждое слагаемое можно объяснить читателю.
//
//   Заметность поста (0…1) — среднее трёх мест поста среди всех постов ЕГО ЖЕ площадки за период:
//     охват  — просмотры;
//     отклик — реакции + 2×репосты + 2×цитаты + комментарии;
//     рывок  — во сколько раз просмотров больше, чем обычно у этого канала.
//   Посты сравниваются только внутри своей площадки: 5 000 просмотров в Telegram и в YouTube — разные вещи.
//   Неизвестный показатель не считается нулём. Если его не показывает вся площадка — он не участвует;
//   если только один канал (выключил реакции) — считается средним: ни наградой, ни наказанием.
//
//   Эхо (0…1) — сколько ДРУГИХ независимых издателей рассказали о том же событии.
//
//   Итог = 100 × (0,7 × заметность самого заметного поста + 0,3 × эхо).
//   Если о событии пишут только каналы без указанного автора, итог умножается на 0,8.
//   В ленте «сейчас» (не в итогах дня) сюжеты старше шести часов плавно теряют балл — до четверти за сутки:
//   вчерашняя новость набрала больше просмотров просто потому, что вышла раньше.

export const WEIGHTS = { reach: 0.35, response: 0.35, lift: 0.3, echo: 0.3 };

/** Отклик в привычных числах; null — площадка или канал не показывает ни одного счётчика. */
export function engagement(m = {}) {
  if ([m.likes, m.reposts, m.quotes, m.replies].every((v) => v == null)) return null;
  return (m.likes || 0) + 2 * (m.reposts || 0) + 2 * (m.quotes || 0) + (m.replies || 0);
}

export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Место значения среди соперников, 0…1. Прибавка к знаменателю сдерживает маленькие площадки:
 * лучший из пяти постов — ещё не событие, лучший из двух тысяч — событие.
 */
export function quantiles(values, damp = 10) {
  const sorted = [...values].sort((a, b) => a - b);
  const bound = (x, strict) => {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (strict ? sorted[mid] < x : sorted[mid] <= x) lo = mid + 1; else hi = mid; }
    return lo;
  };
  return (x) => { const below = bound(x, true); return (below + (bound(x, false) - below) / 2) / (sorted.length + damp); };
}

/** posts → Map(id → { base, reach, response, lift }); usual(post) — обычные просмотры канала или null. */
export function scorePosts(posts, usual = () => null) {
  const parts = posts.map((post) => {
    const views = post.metrics.views ?? null;
    const typical = usual(post);
    return { post, reach: views, response: engagement(post.metrics), lift: views !== null && typical > 0 ? views / typical : null };
  });
  const pools = new Map();
  for (const p of parts) {
    const platform = p.post.platform || "x";
    if (!pools.has(platform)) pools.set(platform, { reach: [], response: [], lift: [] });
    for (const key of ["reach", "response", "lift"]) if (p[key] !== null) pools.get(platform)[key].push(p[key]);
  }
  const rank = new Map([...pools].map(([platform, pool]) => [platform, { reach: quantiles(pool.reach), response: quantiles(pool.response), lift: quantiles(pool.lift) }]));
  return new Map(parts.map((p) => {
    const q = rank.get(p.post.platform || "x");
    let sum = 0;
    let weight = 0;
    for (const key of ["reach", "response", "lift"]) {
      if (p[key] === null && pools.get(p.post.platform || "x")[key].length < 5) continue;
      sum += WEIGHTS[key] * (p[key] === null ? 0.5 : q[key](p[key]));
      weight += WEIGHTS[key];
    }
    return [p.post.id, { base: weight ? sum / weight : 0, lift: p.lift }];
  }));
}

/** Первые голоса важнее: 1 другой издатель → 0,26; 4 → 0,58; 10 → 0,78; 30 → 0,91. */
export const echoShare = (others) => (others > 0 ? 1 - 1 / (1 + 0.35 * others) : 0);

export const storyScore = (base, others, named = true) => 100 * ((1 - WEIGHTS.echo) * base + WEIGHTS.echo * echoShare(others)) * (named ? 1 : 0.8);

/** Доля балла, которая остаётся у сюжета в ленте «сейчас»: 1 до шести часов, 0,75 через сутки. */
export function freshness(ageHours) {
  if (!(ageHours > 6)) return 1;
  return 1 - 0.25 * Math.min(1, (ageHours - 6) / 18);
}
