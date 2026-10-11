// Small fuzzy matcher used by service search and location suggestions. It
// forgives typos ("electrition", "rondebsch") and partial typing ("pl").

// Catalog and place names are normalised over and over while someone
// types, so results are remembered (up to a limit).
const normalized = new Map<string, string>();

export function normalize(text: string) {
  let out = normalized.get(text);
  if (out === undefined) {
    out = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/['’`]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (normalized.size > 5000) normalized.clear();
    normalized.set(text, out);
  }
  return out;
}

// Damerau-Levenshtein (optimal string alignment) edit distance, keeping
// only the three rows it needs.
export function editDistance(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const cols = b.length + 1;
  let before = new Array<number>(cols).fill(0);
  let prev = Array.from({ length: cols }, (_, j) => j);
  let row = new Array<number>(cols).fill(0);
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
    }
    [before, prev, row] = [prev, row, before];
  }
  return prev[b.length];
}

// "pt" for point, "vw" for view: same first and last letter, in order.
function isAbbreviation(q: string, word: string) {
  if (q.length < 2 || q.length > 3 || word.length <= q.length) return false;
  if (q[0] !== word[0] || q[q.length - 1] !== word[word.length - 1]) return false;
  let i = 0;
  for (const ch of word) if (ch === q[i]) i++;
  return i === q.length;
}

// Scores for word pairs already compared, since most of the query is the
// same from one keystroke to the next.
const scored = new Map<string, number>();

function wordScore(q: string, word: string) {
  const key = `${q} ${word}`;
  let score = scored.get(key);
  if (score === undefined) {
    score = scoreWord(q, word);
    if (scored.size > 50000) scored.clear();
    scored.set(key, score);
  }
  return score;
}

function scoreWord(q: string, word: string) {
  if (word === q) return 1;
  if (word.startsWith(q)) return q.length >= 3 ? 0.95 : 0.85;
  // Inside another word counts for little: "gate" is not "fumigate".
  if (q.length >= 4 && word.includes(q)) return 0.5;
  // Plurals: "cockroaches" for cockroach, "taps" for tap.
  if (word.length >= 3 && (q === `${word}s` || q === `${word}es`)) return 0.9;
  if (isAbbreviation(q, word)) return 0.7;
  if (q.length < 3) return 0;
  // Compare against the whole word and against a same-length prefix, so
  // "electrit" matches "electrician" while the user is still typing.
  const longest = Math.max(q.length, word.length);
  // Lengths this far apart can't reach the 0.6 cut-off, so skip the work.
  const whole = Math.abs(q.length - word.length) > longest * 0.4 ? 0 : 1 - editDistance(q, word) / longest;
  const prefix = word.length > q.length ? 1 - editDistance(q, word.slice(0, q.length)) / q.length : 0;
  const best = Math.max(whole, prefix * 0.92);
  return best >= 0.6 ? best * 0.85 : 0;
}

// How well a query matches a piece of text, from 0 (no match) to 1 (exact).
// Every query word has to match some word in the text for a strong score.
export function similarity(query: string, text: string) {
  const q = normalize(query);
  const t = normalize(text);
  if (!q || !t) return 0;
  if (t === q) return 1;
  if (t.startsWith(q)) return 0.97;

  const qWords = q.split(" ");
  const tWords = t.split(" ");
  let total = 0;
  for (const qw of qWords) {
    let best = 0;
    for (const tw of tWords) best = Math.max(best, wordScore(qw, tw));
    // Also try the query word against joined text ("seapoint" vs "sea point").
    best = Math.max(best, wordScore(qw, tWords.join("")));
    total += best;
  }
  let score = total / qWords.length;
  // Matching one word of a longer text ("power" in "Solar and backup
  // power") is a little weaker than matching the whole text.
  if (tWords.length > qWords.length) score = Math.min(score, 0.96);
  // Text that contains the whole query as a phrase, starting on a word,
  // gets a small lift.
  return ` ${t}`.includes(` ${q}`) ? Math.max(score, 0.9) : score;
}

// Best score across several texts (a name plus its keywords, for example).
export function bestSimilarity(query: string, texts: string[]) {
  let best = 0;
  for (const text of texts) {
    const s = similarity(query, text);
    if (s > best) best = s;
    if (best === 1) break;
  }
  return best;
}
