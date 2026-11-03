// Launch market settings. The city and currency are placeholders until the
// launch market is decided; change them here and the whole site follows.
export const site = {
  name: "LekkerFix",
  tagline: "Everything your home needs, from a burst pipe to a weekly clean",
  // Where search and address suggestions work today.
  city: "Cape Town",
  // Where LekkerFix is starting, for copy about the service as a whole.
  launchAreas: "Windhoek and the Western Cape",
  locale: "en-ZA",
  currency: "ZAR",
  currencySymbol: "R",
  supportEmail: "hello@lekkerfix.com",
  // Map centre and search area for location suggestions.
  center: { lat: -33.9249, lng: 18.4241 },
  // Street-level suggestions come from Photon (OpenStreetMap), limited to
  // this box [west, south, east, north]. Swap for Google Places in production.
  geocoder: {
    url: "https://photon.komoot.io/api/",
    bbox: [18.3, -34.4, 19.2, -33.5] as const,
  },
};

// Formatted by hand rather than with Intl, so the server and every browser
// print the same thing ("R 1 450"). Spaces are non-breaking.
export function formatMoney(amount: number) {
  const digits = String(Math.round(Math.abs(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${amount < 0 ? "-" : ""}${site.currencySymbol}\u00a0${digits}`;
}
