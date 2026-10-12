// Suburbs and towns in the launch area with approximate centre points.
// The live product should use a geocoding service (Google Places) instead;
// this list keeps the prototype working offline.
import { site } from "./config";
import { editDistance, normalize, similarity } from "./fuzzy";
import type { LocationValue, Place } from "./types";

export const places: Place[] = [
  // City Bowl
  { name: "Cape Town City Centre", area: "City Bowl", lat: -33.9249, lng: 18.4241, aliases: ["CBD", "Town", "City Centre", "City Bowl", "CPT", "8001"] },
  { name: "Gardens", area: "City Bowl", lat: -33.933, lng: 18.412 },
  { name: "Tamboerskloof", area: "City Bowl", lat: -33.926, lng: 18.406 },
  { name: "Oranjezicht", area: "City Bowl", lat: -33.939, lng: 18.415 },
  { name: "Vredehoek", area: "City Bowl", lat: -33.94, lng: 18.425 },
  { name: "Higgovale", area: "City Bowl", lat: -33.936, lng: 18.404 },
  { name: "Bo-Kaap", area: "City Bowl", lat: -33.9205, lng: 18.414 },
  { name: "De Waterkant", area: "City Bowl", lat: -33.916, lng: 18.417 },
  { name: "Zonnebloem", area: "City Bowl", lat: -33.931, lng: 18.438 },
  { name: "University Estate", area: "City Bowl", lat: -33.937, lng: 18.445 },
  { name: "Walmer Estate", area: "City Bowl", lat: -33.933, lng: 18.447 },
  // Atlantic Seaboard
  { name: "V&A Waterfront", area: "Atlantic Seaboard", lat: -33.9036, lng: 18.4207, aliases: ["Waterfront"] },
  { name: "Green Point", area: "Atlantic Seaboard", lat: -33.908, lng: 18.405 },
  { name: "Mouille Point", area: "Atlantic Seaboard", lat: -33.901, lng: 18.404 },
  { name: "Sea Point", area: "Atlantic Seaboard", lat: -33.915, lng: 18.388, aliases: ["8005"] },
  { name: "Fresnaye", area: "Atlantic Seaboard", lat: -33.922, lng: 18.388 },
  { name: "Bantry Bay", area: "Atlantic Seaboard", lat: -33.927, lng: 18.378 },
  { name: "Clifton", area: "Atlantic Seaboard", lat: -33.938, lng: 18.377 },
  { name: "Camps Bay", area: "Atlantic Seaboard", lat: -33.951, lng: 18.378 },
  { name: "Bakoven", area: "Atlantic Seaboard", lat: -33.961, lng: 18.376 },
  { name: "Llandudno", area: "Atlantic Seaboard", lat: -34.005, lng: 18.342 },
  { name: "Hout Bay", area: "Atlantic Seaboard", lat: -34.04, lng: 18.355 },
  // Southern Suburbs
  { name: "Woodstock", area: "Southern Suburbs", lat: -33.928, lng: 18.448 },
  { name: "Salt River", area: "Southern Suburbs", lat: -33.929, lng: 18.461 },
  { name: "Observatory", area: "Southern Suburbs", lat: -33.938, lng: 18.471, aliases: ["Obs", "7925"] },
  { name: "Mowbray", area: "Southern Suburbs", lat: -33.948, lng: 18.474 },
  { name: "Rosebank", area: "Southern Suburbs", lat: -33.956, lng: 18.473 },
  { name: "Rondebosch", area: "Southern Suburbs", lat: -33.96, lng: 18.474, aliases: ["7700"] },
  { name: "Rondebosch East", area: "Southern Suburbs", lat: -33.974, lng: 18.496 },
  { name: "Newlands", area: "Southern Suburbs", lat: -33.975, lng: 18.463 },
  { name: "Bishopscourt", area: "Southern Suburbs", lat: -33.993, lng: 18.444 },
  { name: "Claremont", area: "Southern Suburbs", lat: -33.983, lng: 18.465, aliases: ["7708"] },
  { name: "Harfield Village", area: "Southern Suburbs", lat: -33.989, lng: 18.474 },
  { name: "Kenilworth", area: "Southern Suburbs", lat: -33.995, lng: 18.473 },
  { name: "Wynberg", area: "Southern Suburbs", lat: -34.004, lng: 18.466, aliases: ["7800"] },
  { name: "Plumstead", area: "Southern Suburbs", lat: -34.02, lng: 18.474 },
  { name: "Constantia", area: "Southern Suburbs", lat: -34.026, lng: 18.428 },
  { name: "Diep River", area: "Southern Suburbs", lat: -34.033, lng: 18.463 },
  { name: "Meadowridge", area: "Southern Suburbs", lat: -34.038, lng: 18.46 },
  { name: "Bergvliet", area: "Southern Suburbs", lat: -34.042, lng: 18.456 },
  { name: "Tokai", area: "Southern Suburbs", lat: -34.056, lng: 18.44 },
  { name: "Kirstenhof", area: "Southern Suburbs", lat: -34.064, lng: 18.452 },
  { name: "Retreat", area: "Southern Suburbs", lat: -34.058, lng: 18.48 },
  { name: "Lakeside", area: "Southern Suburbs", lat: -34.085, lng: 18.456 },
  { name: "Pinelands", area: "Southern Suburbs", lat: -33.937, lng: 18.506, aliases: ["7405"] },
  { name: "Lansdowne", area: "Southern Suburbs", lat: -33.991, lng: 18.5 },
  { name: "Crawford", area: "Southern Suburbs", lat: -33.976, lng: 18.501 },
  { name: "Kenwyn", area: "Southern Suburbs", lat: -33.999, lng: 18.484 },
  { name: "Ottery", area: "Southern Suburbs", lat: -34.018, lng: 18.519 },
  { name: "Southfield", area: "Southern Suburbs", lat: -34.034, lng: 18.488 },
  { name: "Heathfield", area: "Southern Suburbs", lat: -34.045, lng: 18.469 },
  { name: "Steenberg", area: "Southern Suburbs", lat: -34.067, lng: 18.474 },
  { name: "Westlake", area: "Southern Suburbs", lat: -34.079, lng: 18.443 },
  { name: "Athlone", area: "Cape Flats", lat: -33.964, lng: 18.506 },
  { name: "Grassy Park", area: "Cape Flats", lat: -34.05, lng: 18.498 },
  // South Peninsula
  { name: "Muizenberg", area: "South Peninsula", lat: -34.108, lng: 18.469, aliases: ["Muizies"] },
  { name: "St James", area: "South Peninsula", lat: -34.12, lng: 18.458 },
  { name: "Kalk Bay", area: "South Peninsula", lat: -34.128, lng: 18.449 },
  { name: "Fish Hoek", area: "South Peninsula", lat: -34.136, lng: 18.429, aliases: ["7975"] },
  { name: "Noordhoek", area: "South Peninsula", lat: -34.104, lng: 18.373 },
  { name: "Sun Valley", area: "South Peninsula", lat: -34.117, lng: 18.399 },
  { name: "Kommetjie", area: "South Peninsula", lat: -34.14, lng: 18.328 },
  { name: "Glencairn", area: "South Peninsula", lat: -34.162, lng: 18.43 },
  { name: "Scarborough", area: "South Peninsula", lat: -34.201, lng: 18.374 },
  { name: "Simon's Town", area: "South Peninsula", lat: -34.192, lng: 18.433, aliases: ["Simonstown"] },
  // Cape Flats
  { name: "Langa", area: "Cape Flats", lat: -33.944, lng: 18.528 },
  { name: "Gugulethu", area: "Cape Flats", lat: -33.98, lng: 18.57 },
  { name: "Nyanga", area: "Cape Flats", lat: -33.989, lng: 18.588 },
  { name: "Philippi", area: "Cape Flats", lat: -34.004, lng: 18.564 },
  { name: "Mitchells Plain", area: "Cape Flats", lat: -34.05, lng: 18.617 },
  { name: "Khayelitsha", area: "Cape Flats", lat: -34.04, lng: 18.677 },
  { name: "Blue Downs", area: "Cape Flats", lat: -33.99, lng: 18.69 },
  { name: "Eerste River", area: "Cape Flats", lat: -33.996, lng: 18.72 },
  // Northern Suburbs
  { name: "Maitland", area: "Northern Suburbs", lat: -33.922, lng: 18.487 },
  { name: "Brooklyn", area: "Northern Suburbs", lat: -33.909, lng: 18.48 },
  { name: "Thornton", area: "Northern Suburbs", lat: -33.926, lng: 18.534 },
  { name: "Goodwood", area: "Northern Suburbs", lat: -33.91, lng: 18.548 },
  { name: "Monte Vista", area: "Northern Suburbs", lat: -33.889, lng: 18.548 },
  { name: "Edgemead", area: "Northern Suburbs", lat: -33.873, lng: 18.553 },
  { name: "Bothasig", area: "Northern Suburbs", lat: -33.862, lng: 18.54 },
  { name: "Plattekloof", area: "Northern Suburbs", lat: -33.873, lng: 18.577 },
  { name: "Panorama", area: "Northern Suburbs", lat: -33.88, lng: 18.58 },
  { name: "Parow", area: "Northern Suburbs", lat: -33.9, lng: 18.585 },
  { name: "Welgemoed", area: "Northern Suburbs", lat: -33.877, lng: 18.615 },
  { name: "Tyger Valley", area: "Northern Suburbs", lat: -33.873, lng: 18.633 },
  { name: "Bellville", area: "Northern Suburbs", lat: -33.9, lng: 18.629, aliases: ["7530"] },
  { name: "Durbanville", area: "Northern Suburbs", lat: -33.832, lng: 18.647, aliases: ["7550"] },
  { name: "Kuils River", area: "Northern Suburbs", lat: -33.92, lng: 18.67 },
  { name: "Belhar", area: "Northern Suburbs", lat: -33.944, lng: 18.627 },
  { name: "Brackenfell", area: "Northern Suburbs", lat: -33.872, lng: 18.694 },
  { name: "Kraaifontein", area: "Northern Suburbs", lat: -33.846, lng: 18.721 },
  // Blaauwberg and West Coast
  { name: "Century City", area: "Blaauwberg", lat: -33.892, lng: 18.511 },
  { name: "Montague Gardens", area: "Blaauwberg", lat: -33.864, lng: 18.525 },
  { name: "Milnerton", area: "Blaauwberg", lat: -33.877, lng: 18.497, aliases: ["7441"] },
  { name: "Table View", area: "Blaauwberg", lat: -33.824, lng: 18.49 },
  { name: "Parklands", area: "Blaauwberg", lat: -33.809, lng: 18.503 },
  { name: "Sunningdale", area: "Blaauwberg", lat: -33.793, lng: 18.512 },
  { name: "Bloubergstrand", area: "Blaauwberg", lat: -33.801, lng: 18.463, aliases: ["Blouberg"] },
  { name: "Big Bay", area: "Blaauwberg", lat: -33.795, lng: 18.459 },
  { name: "West Beach", area: "Blaauwberg", lat: -33.81, lng: 18.47 },
  { name: "Melkbosstrand", area: "West Coast", lat: -33.728, lng: 18.44 },
  // Helderberg and Winelands
  { name: "Somerset West", area: "Helderberg", lat: -34.079, lng: 18.843, aliases: ["7130"] },
  { name: "Strand", area: "Helderberg", lat: -34.11, lng: 18.825 },
  { name: "Gordon's Bay", area: "Helderberg", lat: -34.157, lng: 18.866 },
  { name: "Stellenbosch", area: "Winelands", lat: -33.932, lng: 18.86, aliases: ["Stellies", "7600"] },
  { name: "Paarl", area: "Winelands", lat: -33.734, lng: 18.964, aliases: ["7646"] },
  { name: "Franschhoek", area: "Winelands", lat: -33.913, lng: 19.121 },
];

export function getPlace(name: string | null | undefined) {
  if (!name) return undefined;
  const lower = name.toLowerCase();
  return places.find((p) => p.name.toLowerCase() === lower);
}

// Straight-line distance in kilometres (haversine).
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestPlace(point: { lat: number; lng: number }) {
  let best = places[0];
  let bestKm = Infinity;
  for (const p of places) {
    const km = distanceKm(point, p);
    if (km < bestKm) {
      best = p;
      bestKm = km;
    }
  }
  return best;
}

// The suburb a located point is in: the one named in its label (a picked
// address like "12 Belmont Road, Rondebosch", or "Near Observatory") when
// it's close by, otherwise the nearest one. Suburb centre points are only
// approximate, so the name in the address is the better guide.
export function placeAt(label: string, point: { lat: number; lng: number }) {
  const named = resolvePlace(label.replace(/^near /i, ""));
  return named && distanceKm(point, named) <= 4 ? named : nearestPlace(point);
}

export function placesWithin(point: { lat: number; lng: number }, km: number) {
  return places
    .map((p) => ({ place: p, km: distanceKm(point, p) }))
    .filter((x) => x.km <= km)
    .sort((a, b) => a.km - b.km)
    .map((x) => x.place);
}

function wordsOf(text: string) {
  return normalize(text).split(" ").filter(Boolean);
}

function namesOf(p: Place) {
  return p.aliases ? [p.name, ...p.aliases] : [p.name];
}

// How well typed text matches a place by its name or another name.
function nameScore(text: string, p: Place) {
  let best = similarity(text, p.name);
  for (const alias of p.aliases ?? []) best = Math.max(best, similarity(text, alias) * 0.98);
  return best;
}

// Words that make the word before them a street ("Strand Street" is not Strand).
const STREET_WORDS = new Set(
  "street str st road rd avenue ave drive dr lane ln crescent cres close way place pl boulevard blvd circle walk terrace".split(" "),
);

// Positions of words that are part of the city's own name in the text.
function cityWords(words: string[]) {
  const city = wordsOf(site.city);
  const marked = new Set<number>();
  for (let i = 0; i + city.length <= words.length; i++) {
    if (city.every((w, k) => words[i + k] === w)) city.forEach((_, k) => marked.add(i + k));
  }
  return marked;
}

// A place named inside longer text, such as an address ("12 Belmont Road,
// Rondebosch"): the best match on a run of words as long as the name.
function namedIn(text: string, p: Place) {
  const words = wordsOf(text);
  const city = cityWords(words);
  let score = 0;
  let at = -1;
  for (const name of namesOf(p)) {
    const n = wordsOf(name).length;
    if (words.length <= n) continue;
    for (let i = 0; i + n <= words.length; i++) {
      if (STREET_WORDS.has(words[i + n] ?? "")) continue;
      // The city at the end of an address ("..., Rondebosch, Cape Town")
      // isn't a suburb, even though "Town" is another name for the centre.
      if (words.slice(i, i + n).every((_, k) => city.has(i + k))) continue;
      const s = similarity(words.slice(i, i + n).join(" "), name);
      if (s > score || (s === score && i > at)) {
        score = s;
        at = i;
      }
    }
  }
  return { score, at };
}

// The places whose names are closest to what the user typed, best first.
// Always returns something for a non-empty query, so a typo still gets
// sensible suggestions instead of an empty list.
export function placeScore(query: string, p: Place) {
  const inside = namedIn(query, p).score;
  return Math.max(nameScore(query, p), similarity(query, `${p.name} ${p.area}`) * 0.9, inside >= 0.85 ? inside * 0.95 : 0);
}

export function suggestPlaces(query: string, limit = 6): Place[] {
  if (!query.trim()) return [];
  const scored = places
    .map((p) => ({ p, score: placeScore(query, p) }))
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
  const strong = scored.filter((s) => s.score >= 0.45);
  return (strong.length ? strong : scored.slice(0, 3)).slice(0, limit).map((s) => s.p);
}

// Turns typed text into a place when it clearly names one ("rondebosch",
// "sea pt", "claremnt", "CBD", "7700", "12 Main Road, Claremont"). Returns
// undefined when the text is ambiguous or unknown.
export function resolvePlace(text: string): Place | undefined {
  const typed = normalize(text);
  if (!typed) return undefined;
  const exact = places.find((p) => namesOf(p).some((n) => normalize(n) === typed));
  if (exact) return exact;
  const [best, second] = places
    .map((p) => ({ p, score: nameScore(text, p) }))
    // On a tie the shorter name wins: "rondebsch" is Rondebosch, not Rondebosch East.
    .sort((a, b) => b.score - a.score || a.p.name.length - b.p.name.length);
  if (best.score >= 0.8 && (!second || best.score - second.score >= 0.05)) return best.p;
  // A small misspelling of the whole name.
  const squash = (t: string) => normalize(t).replace(/ /g, "");
  const allowed = squash(text).length >= 8 ? 2 : 1;
  if (squash(text).length >= 4 && editDistance(squash(text), squash(best.p.name)) <= allowed) return best.p;
  // A suburb named inside an address. The longest name wins ("Rondebosch
  // East" over "Rondebosch"), then the one named last.
  const [inside] = places
    .map((p) => ({ p, ...namedIn(text, p), words: wordsOf(p.name).length }))
    .filter((x) => x.score >= 0.85)
    .sort((a, b) => b.score - a.score || b.words - a.words || b.at - a.at);
  return inside?.p;
}

// Typed text as a location with coordinates when it names a place. A
// suburb on its own takes the place's proper name; an address keeps what
// was typed.
export function locationFromText(text: string): LocationValue | undefined {
  const label = text.trim();
  if (!label) return undefined;
  const place = resolvePlace(label);
  if (!place) return { label };
  const longer = wordsOf(label).length > wordsOf(place.name).length && !namesOf(place).some((n) => normalize(n) === normalize(label));
  return { label: longer ? label : place.name, lat: place.lat, lng: place.lng };
}
