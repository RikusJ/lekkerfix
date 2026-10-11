// Mock data for the prototype. Everything here will come from the database
// once the backend exists.

export type TradeSlug =
  | "plumbing"
  | "electrical"
  | "handyman"
  | "locksmith"
  | "appliances"
  | "roofing";

export type FixedJob = {
  id: string;
  name: string;
  price: number;
  duration: string;
  includes: string;
};

export type Trade = {
  slug: TradeSlug;
  name: string;
  pro: string;
  blurb: string;
  live: boolean;
  problems: string[];
  fixedJobs: FixedJob[];
};

export type Review = {
  name: string;
  suburb: string;
  rating: number;
  date: string;
  job: string;
  text: string;
};

export type Pro = {
  slug: string;
  name: string;
  business: string;
  trade: TradeSlug;
  rating: number;
  reviewCount: number;
  jobsDone: number;
  yearsExperience: number;
  calloutFee: number;
  hourlyRate: number;
  responseMins: number;
  emergency: boolean;
  nextAvailable: string;
  base: string;
  distanceKm: number;
  serviceAreas: string[];
  licence: string;
  insuredFor: string;
  bio: string;
  color: string;
  reviews: Review[];
};

export const trades: Trade[] = [
  {
    slug: "plumbing",
    name: "Plumbing",
    pro: "Plumber",
    blurb: "Leaks, blocked drains, geysers, taps and toilets",
    live: true,
    problems: [
      "Burst or leaking pipe",
      "Blocked drain or toilet",
      "Geyser not heating",
      "Geyser leaking",
      "Dripping tap",
      "Low water pressure",
      "Toilet keeps running",
      "Something else",
    ],
    fixedJobs: [
      {
        id: "drain",
        name: "Unblock a drain or toilet",
        price: 950,
        duration: "About 1 hour",
        includes: "Call-out, rodding or plunging, first hour of labour",
      },
      {
        id: "tap",
        name: "Fix a dripping tap",
        price: 650,
        duration: "About 45 minutes",
        includes: "Call-out, new washer or cartridge, labour",
      },
      {
        id: "geyser-element",
        name: "Replace geyser element and thermostat",
        price: 1650,
        duration: "1 to 2 hours",
        includes: "Call-out, standard element and thermostat, labour",
      },
      {
        id: "toilet-cistern",
        name: "Repair a running toilet cistern",
        price: 850,
        duration: "About 1 hour",
        includes: "Call-out, valve parts, labour",
      },
    ],
  },
  {
    slug: "electrical",
    name: "Electrical",
    pro: "Electrician",
    blurb: "Power faults, tripping, lights, plugs and certificates",
    live: true,
    problems: [
      "No power in part of the house",
      "Earth leakage keeps tripping",
      "Plug or switch not working",
      "Light fitting to install or fix",
      "Burning smell or sparks",
      "Certificate of compliance needed",
      "Inverter or backup power",
      "Something else",
    ],
    fixedJobs: [
      {
        id: "socket",
        name: "Replace a plug socket or switch",
        price: 750,
        duration: "About 45 minutes",
        includes: "Call-out, standard socket or switch, labour",
      },
      {
        id: "light",
        name: "Install a light fitting",
        price: 850,
        duration: "About 1 hour",
        includes: "Call-out, fitting your light, labour",
      },
      {
        id: "trip",
        name: "Find a tripping fault",
        price: 1100,
        duration: "1 to 2 hours",
        includes: "Call-out, fault finding, first two hours",
      },
      {
        id: "coc",
        name: "Certificate of compliance inspection",
        price: 1950,
        duration: "2 to 3 hours",
        includes: "Full inspection and report; repairs quoted separately",
      },
    ],
  },
  {
    slug: "handyman",
    name: "Handyman",
    pro: "Handyman",
    blurb: "Doors, shelves, small repairs around the house",
    live: false,
    problems: [],
    fixedJobs: [],
  },
  {
    slug: "locksmith",
    name: "Locksmith",
    pro: "Locksmith",
    blurb: "Lockouts, broken locks and new keys",
    live: false,
    problems: [],
    fixedJobs: [],
  },
  {
    slug: "appliances",
    name: "Appliance repair",
    pro: "Appliance technician",
    blurb: "Washing machines, fridges, ovens and dishwashers",
    live: false,
    problems: [],
    fixedJobs: [],
  },
  {
    slug: "roofing",
    name: "Roofing",
    pro: "Roofer",
    blurb: "Roof leaks, gutters and waterproofing",
    live: false,
    problems: [],
    fixedJobs: [],
  },
];

export const liveTrades = trades.filter((t) => t.live);

export function getTrade(slug: string | null | undefined) {
  return trades.find((t) => t.slug === slug);
}

export const suburbs = [
  "Gardens",
  "Sea Point",
  "Green Point",
  "Woodstock",
  "Observatory",
  "Rondebosch",
  "Claremont",
  "Newlands",
  "Constantia",
  "Milnerton",
  "Table View",
  "Durbanville",
  "Bellville",
  "Somerset West",
];

export const pros: Pro[] = [
  {
    slug: "thabo-mokoena",
    name: "Thabo Mokoena",
    business: "Mokoena Plumbing",
    trade: "plumbing",
    rating: 4.9,
    reviewCount: 214,
    jobsDone: 486,
    yearsExperience: 12,
    calloutFee: 450,
    hourlyRate: 620,
    responseMins: 12,
    emergency: true,
    nextAvailable: "Today, 14:00 to 16:00",
    base: "Observatory",
    distanceKm: 3.2,
    serviceAreas: ["Observatory", "Woodstock", "Rondebosch", "Claremont", "Gardens"],
    licence: "PIRB registered plumber",
    insuredFor: "R5 million public liability",
    bio: "Qualified plumber with 12 years on Cape Town homes. Geysers, burst pipes and blocked drains are most of my day. I send photos of everything I replace.",
    color: "bg-amber-500",
    reviews: [
      {
        name: "Lerato K.",
        suburb: "Rondebosch",
        rating: 5,
        date: "2 Oct 2026",
        job: "Geyser leaking",
        text: "Arrived within two hours on a Sunday, explained the problem with photos and the price matched the quote exactly.",
      },
      {
        name: "Daniel V.",
        suburb: "Woodstock",
        rating: 5,
        date: "18 Sep 2026",
        job: "Blocked drain",
        text: "Quick, clean and friendly. Left the kitchen tidier than he found it.",
      },
      {
        name: "Priya N.",
        suburb: "Claremont",
        rating: 4,
        date: "30 Aug 2026",
        job: "Low water pressure",
        text: "Found the problem fast. Had to come back for a part the next day but did not charge a second call-out.",
      },
    ],
  },
  {
    slug: "anika-pretorius",
    name: "Anika Pretorius",
    business: "Pretorius Electrical",
    trade: "electrical",
    rating: 5.0,
    reviewCount: 138,
    jobsDone: 301,
    yearsExperience: 9,
    calloutFee: 500,
    hourlyRate: 680,
    responseMins: 18,
    emergency: true,
    nextAvailable: "Today, 16:00 to 18:00",
    base: "Durbanville",
    distanceKm: 6.8,
    serviceAreas: ["Durbanville", "Bellville", "Table View", "Milnerton"],
    licence: "Wireman's licence, registered electrical contractor",
    insuredFor: "R5 million public liability",
    bio: "Fault finding is my favourite part of the job. I also do compliance certificates for home sales and inverter installs.",
    color: "bg-sky-600",
    reviews: [
      {
        name: "Johan B.",
        suburb: "Bellville",
        rating: 5,
        date: "5 Oct 2026",
        job: "Earth leakage keeps tripping",
        text: "Two other electricians could not find it. Anika had it sorted in an hour. Will use again.",
      },
      {
        name: "Michelle D.",
        suburb: "Durbanville",
        rating: 5,
        date: "21 Sep 2026",
        job: "Certificate of compliance",
        text: "Clear report, fair price for the repairs, certificate the same week.",
      },
    ],
  },
  {
    slug: "sipho-dlamini",
    name: "Sipho Dlamini",
    business: "Atlantic Plumbing Co.",
    trade: "plumbing",
    rating: 4.8,
    reviewCount: 96,
    jobsDone: 233,
    yearsExperience: 7,
    calloutFee: 400,
    hourlyRate: 560,
    responseMins: 25,
    emergency: false,
    nextAvailable: "Tomorrow, 08:00 to 10:00",
    base: "Sea Point",
    distanceKm: 4.1,
    serviceAreas: ["Sea Point", "Green Point", "Gardens", "Woodstock"],
    licence: "PIRB registered plumber",
    insuredFor: "R2 million public liability",
    bio: "Apartment specialist on the Atlantic Seaboard. Leaks between floors, low pressure and bathroom fittings.",
    color: "bg-emerald-600",
    reviews: [
      {
        name: "Sarah M.",
        suburb: "Sea Point",
        rating: 5,
        date: "28 Sep 2026",
        job: "Dripping tap",
        text: "On time, fixed price as promised, done in 30 minutes.",
      },
      {
        name: "Ahmed P.",
        suburb: "Green Point",
        rating: 4,
        date: "10 Sep 2026",
        job: "Leak into the flat below",
        text: "Traced the leak to our shower and sorted it. Good communication with the body corporate.",
      },
    ],
  },
  {
    slug: "kyle-adams",
    name: "Kyle Adams",
    business: "Bright Spark Electrical",
    trade: "electrical",
    rating: 4.7,
    reviewCount: 74,
    jobsDone: 158,
    yearsExperience: 5,
    calloutFee: 420,
    hourlyRate: 590,
    responseMins: 30,
    emergency: true,
    nextAvailable: "Today, 18:00 to 20:00",
    base: "Claremont",
    distanceKm: 2.5,
    serviceAreas: ["Claremont", "Newlands", "Rondebosch", "Constantia", "Observatory"],
    licence: "Wireman's licence",
    insuredFor: "R2 million public liability",
    bio: "Evening and weekend call-outs for the southern suburbs. Lights, plugs, DB boards and backup power.",
    color: "bg-violet-600",
    reviews: [
      {
        name: "Naledi S.",
        suburb: "Newlands",
        rating: 5,
        date: "3 Oct 2026",
        job: "No power in part of the house",
        text: "Came out at 19:30 and found a burnt connection in the DB board. Great service.",
      },
      {
        name: "Tom H.",
        suburb: "Constantia",
        rating: 4,
        date: "14 Sep 2026",
        job: "Light fitting to install",
        text: "Neat work. A bit late but messaged ahead to say so.",
      },
    ],
  },
  {
    slug: "marlene-jacobs",
    name: "Marlene Jacobs",
    business: "Jacobs & Sons Plumbing",
    trade: "plumbing",
    rating: 4.9,
    reviewCount: 321,
    jobsDone: 702,
    yearsExperience: 21,
    calloutFee: 550,
    hourlyRate: 700,
    responseMins: 15,
    emergency: true,
    nextAvailable: "Today, 12:00 to 14:00",
    base: "Bellville",
    distanceKm: 9.4,
    serviceAreas: ["Bellville", "Durbanville", "Milnerton", "Table View"],
    licence: "PIRB licensed plumber, geyser installer",
    insuredFor: "R5 million public liability",
    bio: "Family business since 2005. We handle geyser replacements end to end, including the insurance paperwork.",
    color: "bg-rose-600",
    reviews: [
      {
        name: "Pieter L.",
        suburb: "Table View",
        rating: 5,
        date: "7 Oct 2026",
        job: "Geyser burst",
        text: "New geyser in the same day and they dealt with our insurer directly. Brilliant.",
      },
      {
        name: "Fatima A.",
        suburb: "Milnerton",
        rating: 5,
        date: "25 Sep 2026",
        job: "Toilet keeps running",
        text: "Fixed price, no surprises.",
      },
    ],
  },
  {
    slug: "lwazi-ndlovu",
    name: "Lwazi Ndlovu",
    business: "Ndlovu Electric",
    trade: "electrical",
    rating: 4.8,
    reviewCount: 52,
    jobsDone: 117,
    yearsExperience: 6,
    calloutFee: 450,
    hourlyRate: 610,
    responseMins: 40,
    emergency: false,
    nextAvailable: "Tomorrow, 10:00 to 12:00",
    base: "Woodstock",
    distanceKm: 1.8,
    serviceAreas: ["Woodstock", "Observatory", "Gardens", "Sea Point", "Green Point"],
    licence: "Wireman's licence, registered electrical contractor",
    insuredFor: "R2 million public liability",
    bio: "Renovation and rewiring jobs in older city homes, plus compliance certificates.",
    color: "bg-teal-600",
    reviews: [
      {
        name: "Chloe R.",
        suburb: "Gardens",
        rating: 5,
        date: "1 Oct 2026",
        job: "Certificate of compliance",
        text: "Very thorough and explained what each repair was for.",
      },
    ],
  },
];

export function getPro(slug: string | null | undefined) {
  return pros.find((p) => p.slug === slug);
}

export function prosForTrade(trade: TradeSlug) {
  return pros.filter((p) => p.trade === trade);
}
