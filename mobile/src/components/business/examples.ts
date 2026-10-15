// Ideas for a first price list, by service. Owners set their own prices.
// A copy of the website's src/app/business/services/examples.ts (the app
// can only import src/lib): keep the two in step.
import type { BookingType, PriceType, Service } from "@shared/types";

export type ListingExample = { name: string; priceType: PriceType; duration: string };

const byService: Record<string, ListingExample[]> = {
  plumbing: [
    { name: "Fix a dripping tap", priceType: "fixed", duration: "About 1 hour" },
    { name: "Unblock a drain or toilet", priceType: "from", duration: "1 to 2 hours" },
    { name: "Plumbing labour", priceType: "hourly", duration: "Minimum 1 hour" },
    { name: "Replace a geyser", priceType: "quote", duration: "Half a day (4 hours)" },
  ],
  electrical: [
    { name: "Replace a plug or light switch", priceType: "fixed", duration: "About 1 hour" },
    { name: "Find and fix a tripping fault", priceType: "from", duration: "1 to 2 hours" },
    { name: "Certificate of compliance (CoC)", priceType: "from", duration: "2 to 3 hours" },
    { name: "Inverter or backup power install", priceType: "quote", duration: "Varies by job" },
  ],
  handyman: [
    { name: "Hang shelves, pictures or mirrors", priceType: "from", duration: "About 1 hour" },
    { name: "Assemble flat-pack furniture", priceType: "from", duration: "1 to 3 hours" },
    { name: "Handyman by the hour", priceType: "hourly", duration: "Minimum 2 hours" },
  ],
  locksmith: [
    { name: "Locked out: open a door", priceType: "fixed", duration: "About 30 minutes" },
    { name: "Change a lock cylinder", priceType: "from", duration: "About 1 hour" },
    { name: "Security gate lock repair", priceType: "from", duration: "About 1 hour" },
  ],
  "appliance-repair": [
    { name: "Washing machine check and diagnosis", priceType: "fixed", duration: "About 1 hour" },
    { name: "Fridge or freezer not cooling", priceType: "from", duration: "1 to 2 hours" },
    { name: "Oven or stove element replacement", priceType: "from", duration: "About 1 hour" },
  ],
  painting: [
    { name: "Paint one room, walls only", priceType: "from", duration: "1 to 2 days" },
    { name: "Paint a ceiling", priceType: "from", duration: "Half a day (4 hours)" },
    { name: "Exterior painting", priceType: "quote", duration: "Varies by job" },
  ],
  "domestic-workers": [
    { name: "Half-day clean", priceType: "fixed", duration: "Half a day (4 hours)" },
    { name: "Full-day clean", priceType: "fixed", duration: "Full day (8 hours)" },
    { name: "Laundry and ironing", priceType: "hourly", duration: "Minimum 2 hours" },
  ],
  "deep-cleaning": [
    { name: "Move-out clean, 2 bedrooms", priceType: "from", duration: "Full day (8 hours)" },
    { name: "Oven and kitchen degrease", priceType: "fixed", duration: "2 to 3 hours" },
    { name: "After-builders clean", priceType: "quote", duration: "Varies by job" },
  ],
  "carpet-upholstery": [
    { name: "Steam clean a 3-seater couch", priceType: "fixed", duration: "About 1 hour" },
    { name: "Carpet cleaning per room", priceType: "fixed", duration: "About 30 minutes" },
    { name: "Mattress cleaning", priceType: "fixed", duration: "About 30 minutes" },
  ],
  "window-cleaning": [
    { name: "Windows, single-storey home", priceType: "from", duration: "2 to 3 hours" },
    { name: "Windows, double-storey home", priceType: "from", duration: "Half a day (4 hours)" },
    { name: "Solar panel clean", priceType: "from", duration: "1 to 2 hours" },
  ],
  "pest-control": [
    { name: "Cockroach and ant treatment", priceType: "from", duration: "1 to 2 hours" },
    { name: "Rats and mice", priceType: "from", duration: "About 1 hour" },
    { name: "Termite or borer inspection", priceType: "quote", duration: "About 1 hour" },
  ],
  "nannies-carers": [
    { name: "Babysitting", priceType: "hourly", duration: "Minimum 3 hours" },
    { name: "Full-day nanny", priceType: "fixed", duration: "Full day (8 hours)" },
    { name: "Carer for an elderly parent", priceType: "hourly", duration: "Minimum 4 hours" },
  ],
  "pet-care": [
    { name: "Dog walk", priceType: "fixed", duration: "About 30 minutes" },
    { name: "Pet sitting visit", priceType: "fixed", duration: "About 1 hour" },
    { name: "Mobile dog wash", priceType: "from", duration: "About 1 hour" },
  ],
  "garden-services": [
    { name: "Weekly garden service", priceType: "fixed", duration: "Half a day (4 hours)" },
    { name: "Lawn mowing and edging", priceType: "from", duration: "1 to 2 hours" },
    { name: "Garden clean-up and refuse removal", priceType: "quote", duration: "Varies by job" },
  ],
  "pool-services": [
    { name: "Weekly pool clean", priceType: "fixed", duration: "About 1 hour" },
    { name: "Green pool treatment", priceType: "from", duration: "2 to 3 visits" },
    { name: "Pool pump repair", priceType: "from", duration: "1 to 2 hours" },
  ],
};

const byBooking: Record<BookingType, ListingExample[]> = {
  callout: [
    { name: "Call-out and first hour", priceType: "fixed", duration: "About 1 hour" },
    { name: "Labour per hour", priceType: "hourly", duration: "Minimum 1 hour" },
    { name: "Bigger jobs", priceType: "quote", duration: "Varies by job" },
  ],
  visit: [
    { name: "Half-day visit", priceType: "fixed", duration: "Half a day (4 hours)" },
    { name: "Full-day visit", priceType: "fixed", duration: "Full day (8 hours)" },
    { name: "By the hour", priceType: "hourly", duration: "Minimum 2 hours" },
  ],
  quote: [
    { name: "Site visit and quote", priceType: "fixed", duration: "About 1 hour" },
    { name: "Small job", priceType: "from", duration: "Half a day (4 hours)" },
    { name: "Larger projects", priceType: "quote", duration: "Varies by job" },
  ],
};

export function listingExamples(service: Service | undefined): ListingExample[] {
  if (!service) return byBooking.quote;
  return byService[service.slug] ?? byBooking[service.booking];
}

// Suggestions for the duration box; owners can type anything.
export const durationSuggestions = [
  "About 30 minutes",
  "About 1 hour",
  "1 to 2 hours",
  "2 to 3 hours",
  "Half a day (4 hours)",
  "Full day (8 hours)",
  "Minimum 2 hours",
  "Varies by job",
];

// The usual way a service is priced, for a new listing.
export function defaultPriceType(service: Service | undefined): PriceType {
  return service?.booking === "quote" ? "from" : "fixed";
}
