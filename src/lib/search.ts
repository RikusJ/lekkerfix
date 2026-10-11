// Free-text search over the catalog: services (by name and keywords),
// common problems, fixed-price jobs and pros. Typos are forgiven.
import { bestSimilarity, normalize, similarity } from "./fuzzy";
import { pros, services } from "./catalog";
import type { FixedJob, Pro, Service } from "./types";

export type Suggestion =
  | { kind: "service"; service: Service; label: string; score: number }
  | { kind: "problem"; service: Service; label: string; score: number }
  | { kind: "job"; service: Service; job: FixedJob; label: string; score: number }
  | { kind: "pro"; pro: Pro; service: Service; label: string; score: number };

const MIN_SCORE = 0.55;

// What people ask for most, for an empty search box and as a fallback.
export const POPULAR_SERVICES = [
  "plumbing",
  "electrical",
  "domestic-workers",
  "garden-services",
  "handyman",
  "pool-services",
  "pest-control",
  "aircon",
];

// Filler words that say nothing about the service ("I need a plumber").
const FILLER = new Set(
  "a an the my our me we us i im ive is are am was be been it its in on at of for to and or with need needs want wants looking someone somebody please can could you get got have has this that these some do does very really just also from up there here".split(
    " ",
  ),
);

// Words that only say what kind of help is wanted, or when. They are
// ignored when the query has something more specific ("fix fridge" is about
// the fridge, "tap brake" is about the tap).
const GENERIC = new Set(
  [
    "fix fixed fixing repair repairs repaired broken break breaks breaking broke brake brakes new install installed installation replace",
    "help service services problem problems issue issues not working work kill rid stuck off guy guys person people company near nearby local cheap good best urgent urgently asap now",
    "today tomorrow once every week weeks day days morning afternoon evening",
    "monday mondays tuesday tuesdays wednesday wednesdays thursday thursdays friday fridays saturday saturdays sunday sundays weekend weekends",
  ]
    .join(" ")
    .split(" "),
);

function contentWords(query: string) {
  const words = normalize(query)
    .split(" ")
    .filter((w) => w && !FILLER.has(w));
  const specific = words.filter((w) => !GENERIC.has(w));
  return specific.length ? specific : words;
}

// Every word a service is known by: its name and keywords, then (weighted
// lower) its problems and jobs.
const vocabulary = new Map<string, { main: string[]; extra: string[] }>();
function serviceWords(s: Service) {
  let words = vocabulary.get(s.slug);
  if (!words) {
    const split = (texts: string[]) => [...new Set(texts.flatMap((t) => normalize(t).split(" ")))].filter((w) => !FILLER.has(w));
    const main = split([s.name, s.pro, ...s.keywords]);
    const extra = split([...s.problems, ...s.fixedJobs.map((j) => j.name)]).filter((w) => !main.includes(w));
    words = { main, extra };
    vocabulary.set(s.slug, words);
  }
  return words;
}

// Each query word scored against all of a service's words, so words from
// different places still add up: "leaking tap" hits the keywords "leaking"
// and "tap". One word that clearly names the service carries the query on
// its own, so an unknown extra word ("garden boy") doesn't sink it.
function spreadScore(query: string, s: Service) {
  const words = contentWords(query);
  if (!words.length) return 0;
  const { main, extra } = serviceWords(s);
  let total = 0;
  let strongest = 0;
  for (const w of words) {
    const onMain = bestSimilarity(w, main);
    total += Math.max(onMain, bestSimilarity(w, extra) * 0.75);
    if (onMain >= 0.9) strongest = Math.max(strongest, onMain);
  }
  return Math.max(total / words.length, strongest * 0.85) * 0.88;
}

// The service's name and keywords only. A keyword that is exactly what was
// typed beats a partial match on a longer name.
function nameScore(query: string, s: Service) {
  const name = Math.max(similarity(query, s.name), similarity(query, s.pro));
  const keyword = bestSimilarity(query, s.keywords);
  return Math.max(name, keyword === 1 ? 0.99 : keyword * 0.95);
}

function coreOf(query: string) {
  const core = contentWords(query).join(" ");
  return core && core !== normalize(query) ? core : "";
}

// Matches on the service's own name and keywords, also trying the query
// without filler ("fix my gate" as "gate").
function mainScore(query: string, s: Service) {
  const core = coreOf(query);
  return Math.max(nameScore(query, s), core ? nameScore(core, s) * 0.97 : 0);
}

function serviceScore(query: string, s: Service) {
  return Math.max(mainScore(query, s), spreadScore(query, s));
}

// Services that match the query, best first.
export function matchServices(query: string, limit = 6): { service: Service; score: number }[] {
  if (!query.trim()) return [];
  const scored = services
    .map((service) => {
      // A service also matches when one of its problems or jobs matches
      // ("geyser leaking" finds Plumbing).
      const viaProblem = bestSimilarity(query, [...service.problems, ...service.fixedJobs.map((j) => j.name)]) * 0.85;
      return { service, score: Math.max(serviceScore(query, service), viaProblem), main: mainScore(query, service) };
    })
    .filter((x) => x.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  // Keep only matches close to the best one, so "plumber" doesn't also list
  // every service that happens to share a word. Extra services must match
  // on their own name or keywords, not just a word in a problem.
  const best = scored[0].score;
  const cutoff = Math.max(MIN_SCORE, best - (best >= 0.95 ? 0.1 : 0.2));
  return scored
    .filter((x, i) => i === 0 || (x.score >= cutoff && x.main >= MIN_SCORE))
    .slice(0, limit)
    .map(({ service, score }) => ({ service, score }));
}

// Pros whose name or business name matches ("Thabo", "Mokoena Plumbing").
export function matchPros(query: string, limit = 6): { pro: Pro; score: number }[] {
  if (normalize(query).length < 3) return [];
  return pros
    .map((pro) => ({ pro, score: Math.max(similarity(query, pro.business), similarity(query, pro.name)) }))
    .filter((x) => x.score >= 0.75)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Mixed suggestions for the search box, best first.
export function searchCatalog(query: string, limit = 8): Suggestion[] {
  if (!query.trim()) return [];
  const out: Suggestion[] = [];

  for (const service of services) {
    const score = serviceScore(query, service);
    if (score >= MIN_SCORE) out.push({ kind: "service", service, label: service.name, score: score + 0.05 });

    for (const problem of service.problems) {
      if (/^something else/i.test(problem)) continue;
      const s = similarity(query, problem);
      if (s >= 0.6) out.push({ kind: "problem", service, label: problem, score: s * 0.95 });
    }
    for (const job of service.fixedJobs) {
      const s = similarity(query, job.name);
      if (s >= 0.6) out.push({ kind: "job", service, job, label: job.name, score: s * 0.93 });
    }
  }

  for (const { pro, score } of matchPros(query, 10)) {
    const service = services.find((x) => x.slug === pro.service);
    if (service) out.push({ kind: "pro", pro, service, label: pro.business, score: score * 0.9 });
  }

  out.sort((a, b) => b.score - a.score);
  // Drop weak extras when there is a strong match ("maid" shouldn't also
  // list Handyman for its "maintenance" keyword).
  const floor = out.length ? out[0].score - 0.3 : 0;

  // One entry per label, and at most 3 problems or jobs per service so one
  // trade doesn't crowd out the rest.
  const seen = new Set<string>();
  const perService = new Map<string, number>();
  const result: Suggestion[] = [];
  for (const s of out) {
    if (s.score < floor) break;
    const key = `${s.kind}:${s.label.toLowerCase()}`;
    if (seen.has(key)) continue;
    if (s.kind === "problem" || s.kind === "job") {
      const n = perService.get(s.service.slug) ?? 0;
      if (n >= 3) continue;
      perService.set(s.service.slug, n + 1);
    }
    seen.add(key);
    result.push(s);
    if (result.length >= limit) break;
  }
  return result;
}

// Letter-pair overlap, so even badly garbled text ranks the closest
// services first when nothing matches properly.
function pairs(text: string) {
  const t = normalize(text).replace(/ /g, "");
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

function pairOverlap(a: string, b: string) {
  const pa = pairs(a);
  const pool = pairs(b);
  if (!pa.length || !pool.length) return 0;
  const total = pa.length + pool.length;
  let hits = 0;
  for (const p of pa) {
    const i = pool.indexOf(p);
    if (i >= 0) {
      hits++;
      pool.splice(i, 1);
    }
  }
  return (2 * hits) / total;
}

export function popularServices(limit = POPULAR_SERVICES.length) {
  return POPULAR_SERVICES.slice(0, limit)
    .map((slug) => services.find((s) => s.slug === slug))
    .filter((s): s is Service => Boolean(s));
}

// For a query nothing matches: the services nearest to it, or (close:
// false) the popular services when nothing is even near, such as gibberish.
export function closestServices(query: string, limit = 3): { list: Service[]; close: boolean } {
  const scored = services
    .map((service, i) => {
      const words = [service.name, service.pro, ...service.keywords];
      const fuzzy = bestSimilarity(query, [...words, ...service.problems]);
      const letters = Math.max(...words.map((w) => pairOverlap(query, w)));
      return { service, i, score: Math.max(fuzzy, letters * 0.9) };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i);
  if ((scored[0]?.score ?? 0) < 0.45) return { list: popularServices(limit), close: false };
  return { list: scored.slice(0, limit).map((x) => x.service), close: true };
}
