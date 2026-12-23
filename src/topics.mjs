// Темы постов по словарю понятий (src/lexicon.mjs). Не ИИ: каждую метку можно объяснить словом из текста.
import { TOPIC_IDS } from "./feed.mjs";
import { PHRASES, conceptOf, scriptOf } from "./lexicon.mjs";

const WORD = /[\p{L}][\p{L}\p{M}-]*/gu;

/** Баллы тем: слова начала поста весят больше; повторы одного понятия не накручивают тему. */
export function topicScores(post) {
  const text = `${post.text || ""} ${post.context || ""} ${post.quoted?.text || ""}`
    .replace(/https?:\/\/\S+|@\w+/g, " ").replace(/[՛՞՜]/g, "").slice(0, 700);
  const seen = new Map();
  for (const m of text.matchAll(WORD)) {
    const hit = conceptOf(m[0], scriptOf(m[0]));
    if (!hit?.topic) continue;
    const weight = hit.weight * (m.index < 160 ? 1.5 : 1);
    if (!seen.has(hit.concept) || seen.get(hit.concept).weight < weight) seen.set(hit.concept, { topic: hit.topic, weight });
  }
  for (const [re, hit] of PHRASES) if (re.test(text) && !(seen.get(hit.concept)?.weight >= hit.weight)) seen.set(hit.concept, hit);
  const scores = {};
  for (const { topic, weight } of seen.values()) scores[topic] = (scores[topic] || 0) + weight;
  if (post.sourceTopic) scores[post.sourceTopic] = (scores[post.sourceTopic] || 0) + 3;
  return scores;
}

export function pickTopics(scores, limit = 2) {
  const list = Object.entries(scores).filter(([, s]) => s >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!list.length) return ["other"];
  const best = list[0][1];
  return list.filter(([, s]) => s >= best * 0.55).slice(0, limit).map(([id]) => id);
}

export function topicsOf(post) {
  if (Array.isArray(post.topics)) {
    const topics = [...new Set(post.topics.filter((t) => TOPIC_IDS.includes(t)))];
    if (topics.length) return topics;
  }
  return pickTopics(topicScores(post));
}
