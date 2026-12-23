// Рекламные посты каналов в ленту не входят: место в reverb не покупается и чужой рекламой.
// Ищем только явную маркировку и ставки — новость О рекламе или О розыгрыше призов не отсеиваем зря.
const MARKED = [
  /(?:^|[\s(])#(?:реклама|промо|спонсорск\p{L}*|ad|ads|sponsored|promo|գովազդ\p{L}*)(?![\p{L}\d_])/iu,
  /(?:^|\n)[^\p{L}\n]{0,6}(?:реклама|на правах рекламы|գովազդ|advertisement|sponsored)[^\p{L}\n]{0,4}(?:\n|$)/iu,
  /\berid\s*[:=]/i,
  /промокод|պրոմոկոդ|promo\s?code/iu,
];
const GAMBLING = /казино|букмекер|1xbet|melbet|roobet|vbet|totogaming|тотогейминг|խաղադրույք|фрибет|free\s?bet|casino bonus/iu;

export const isAd = (post) => MARKED.some((re) => re.test(post.text)) || GAMBLING.test(post.text);
