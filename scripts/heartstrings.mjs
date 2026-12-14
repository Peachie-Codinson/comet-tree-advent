/**
 * Picks the heartstrings: one tree joining every day in content/heartstrings.json's topics, so the heart holds
 * as few strings as it can (one fewer than the days) while every day is reached.
 *
 * A string may join two days only if they share a topic, and it carries every topic they share. The tree is
 * chosen so the most topics on any one string (the bottleneck) is as low as it can be, then so that as many
 * topics as possible appear on some string, then so that as few strings as possible carry more than one.
 * Writes the strings back into the same file, under "strings". Run with `npm run strings` after changing topics.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'content/heartstrings.json';
const data = JSON.parse(readFileSync(FILE, 'utf8'));
// A topic's days, in order (the order no longer shapes anything).
const topics = Object.fromEntries(Object.entries(data.topics).map(([w, d]) => [w, [...d].sort((a, b) => a - b)]));
const days = [...new Set(Object.values(topics).flat())].sort((a, b) => a - b);

const shared = (a, b) => Object.keys(topics).filter((w) => topics[w].includes(a) && topics[w].includes(b));
const all = [];
for (const a of days) for (const b of days) if (a < b && shared(a, b).length) all.push({ a, b, words: shared(a, b) });

/** Which group each day is in, given some strings: days joined by them share a root. */
function rootsOf(strings) {
  const up = new Map(days.map((d) => [d, d]));
  const root = (d) => (up.get(d) === d ? d : root(up.get(d)));
  for (const s of strings) up.set(root(s.a), root(s.b));
  return root;
}

// The lowest bottleneck: the fewest topics per string that still joins every day (Kruskal, lightest first).
let cap = 0;
for (let k = 1; !cap; k++) {
  const root = rootsOf(all.filter((s) => s.words.length <= k));
  if (days.every((d) => root(d) === root(days[0]))) cap = k;
  if (k > Object.keys(topics).length) throw new Error('Some day shares no topic with any other.');
}
const pairs = all.filter((s) => s.words.length <= cap);

// Within that, search for the tree showing the most topics, with the fewest strings carrying more than one.
let seed = 25;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const score = (t) => -100 * new Set(t.flatMap((s) => s.words)).size + t.filter((s) => s.words.length > 1).length;
function randomTree() {
  const t = [];
  for (const s of pairs.slice().sort(() => rnd() - 0.5)) {
    const root = rootsOf(t);
    if (root(s.a) !== root(s.b)) t.push(s);
  }
  return t;
}
function neighbour(t) {
  const next = t.slice();
  next.splice(Math.floor(rnd() * next.length), 1);
  const root = rootsOf(next);
  const across = pairs.filter((s) => root(s.a) !== root(s.b));
  next.push(across[Math.floor(rnd() * across.length)]);
  return next;
}
let best = null;
let bestScore = Infinity;
for (let run = 0; run < 30; run++) {
  let cur = randomTree();
  let curScore = score(cur);
  let heat = 30;
  for (let i = 0; i < 20000; i++) {
    const next = neighbour(cur);
    const s = score(next);
    if (s <= curScore || rnd() < Math.exp((curScore - s) / heat)) [cur, curScore] = [next, s];
    if (curScore < bestScore) [best, bestScore] = [cur, curScore];
    heat *= 0.9996;
  }
}

best.sort((x, y) => x.a - y.a || x.b - y.b);
const shown = new Set(best.flatMap((s) => s.words));
const out = JSON.stringify({ topics, strings: best.map((s) => [s.a, s.b]) }, null, 2)
  // One topic or one string to a line.
  .replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, list) => `[${list.split(/,\s*/).join(', ')}]`);
writeFileSync(FILE, `${out}\n`);
for (const s of best) console.log(`${s.a}-${s.b}: ${s.words.join(', ')}`);
console.log(`${best.length} strings, at most ${cap} topic(s) each; ${shown.size} of ${Object.keys(topics).length} topics shown.`);
const hidden = Object.keys(topics).filter((w) => !shown.has(w));
if (hidden.length) console.log(`Not on any string: ${hidden.join(', ')}`);
