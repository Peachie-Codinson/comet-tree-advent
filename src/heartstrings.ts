import topics from '../content/heartstrings.json';

/**
 * The heartstrings, from content/heartstrings.json: each topic is one word, with the days it runs through, in
 * order. Every neighbouring pair of days in that list is joined by a string, so a topic is a path through its
 * days. A string between two days carries every topic that joins them, so it can have more than one word.
 */
export const TOPICS: Record<string, number[]> = topics;

export type Tie = { a: number; b: number; words: string[] };

export const TIES: Tie[] = (() => {
  const ties = new Map<string, Tie>();
  for (const [word, days] of Object.entries(TOPICS))
    for (let i = 1; i < days.length; i++) {
      const [a, b] = [days[i - 1], days[i]].sort((x, y) => x - y);
      const key = `${a}-${b}`;
      const tie = ties.get(key) ?? { a, b, words: [] };
      tie.words.push(word);
      ties.set(key, tie);
    }
  return [...ties.values()];
})();

/** "1, 3, 5 and 8", in day order. */
export function daysOf(word: string) {
  const days = [...(TOPICS[word] ?? [])].sort((x, y) => x - y);
  return days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days.join('');
}
