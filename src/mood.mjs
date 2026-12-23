// Одобрение и неодобрение в реакциях. Остальные значки (😢 печаль, 😱 удивление, 😁 смех) толкуют по-разному —
// их не относим никуда.
export const MOOD = new Map([...["👍", "❤", "🔥", "👏", "🎉", "💯", "🙏", "😍", "🥰", "🤩", "🏆", "💪", "🤝", "🤗", "😘", "👌", "🫡", "🕊", "❤‍🔥", "💘", "🍾"].map((e) => [e, "for"]), ...["👎", "🤬", "💩", "🤮", "😡", "🤡", "🖕"].map((e) => [e, "against"])]);
// Под чужими словами злость чаще относится к событию («его не пускают к врачу» — 😡), а не к говорящему.
const ANGER = new Set(["🤬", "😡"]);
export const sameEmoji = (e) => String(e || "").replace(/[\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu, "");

/** Реакции под чьим-то высказыванием → { yes, no }: сколько за и сколько против. */
export function mood(reactions = []) {
  const out = { yes: 0, no: 0 };
  for (const [emoji, n] of reactions) {
    const side = MOOD.get(sameEmoji(emoji));
    if (side && !ANGER.has(sameEmoji(emoji))) out[side === "for" ? "yes" : "no"] += n;
  }
  return out;
}
