import data from '../content/heartstrings.json';

/**
 * The heartstrings, from content/heartstrings.json. Each topic is one word with the days it touches. The
 * strings are one tree joining every one of those days (picked by `npm run strings`, scripts/heartstrings.mjs):
 * a string joins two days that share a topic, and carries every topic they share, so it can have more than
 * one word. A topic's strings are the ones that carry its word.
 */
export const TOPICS: Record<string, number[]> = data.topics;

export type Tie = { a: number; b: number; words: string[] };

export const TIES: Tie[] = (data.strings as number[][]).map(([a, b]) => ({
  a,
  b,
  words: Object.keys(TOPICS).filter((w) => TOPICS[w].includes(a) && TOPICS[w].includes(b)),
}));

/** The days a topic's strings reach, "1, 3, 5 and 8", in day order. */
export function daysOf(word: string) {
  const days = [...new Set(TIES.filter((t) => t.words.includes(word)).flatMap((t) => [t.a, t.b]))].sort((x, y) => x - y);
  return days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days.join('');
}
