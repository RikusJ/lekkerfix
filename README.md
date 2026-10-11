# Fixora

Fixora is "Fresha for home services": homeowners book vetted pros for everything a home needs, from plumbers and electricians to domestic workers, nannies, cleaners, builders, gardeners, pool technicians, security installers and movers. Pros run quotes, bookings, invoices and payments in one place.

This repository holds the customer website. It is a clickable prototype: services, pros, prices and reviews are sample data in `src/lib/catalog/`, jobs are saved in the browser's localStorage, and payments are simulated. No backend yet.

## What's in it

| Page | Path |
| --- | --- |
| Home: search (what and where), emergency call-out, every service by group, domestic workers, fixed-price jobs, trust | `/` |
| Job request: service, problem and photos, urgency, address, review | `/request` |
| Your job: quotes arrive, accept and pay, booking status | `/jobs/[id]` |
| Find a pro: search any service, near any suburb or address, emergency only; sort | `/pros` |
| Pro profile: badges, fixed prices, where they work, reviews, request a quote | `/pros/[slug]` |
| For pros: features, services, verification, pricing, apply to join | `/for-pros` |

## Services

Every service is live. They are grouped like this:

| Group | Services |
| --- | --- |
| Repairs and trades | Plumbing, electrical, handyman, locksmith, appliance repair, roofing, painting, carpentry, tiling and flooring, glass and glazing, building and renovations, damp proofing and waterproofing |
| Cleaning and home help | Domestic workers (maids and helpers), deep cleaning, carpet and upholstery cleaning, window cleaning, pest control, nannies and carers, pet care, odd jobs and errands |
| Garden and outdoor | Garden services, pool services, tree felling, paving, boreholes and water tanks |
| Installs and tech | Air conditioning, solar and backup power, gate and garage doors, security and CCTV, TV installation, gas installation |
| Moving and removals | Removals, rubbish removal |

The catalog lives in `src/lib/catalog/`:

- `index.ts`: the groups, plus `services` and `pros` gathered from the files below.
- `repairs.ts`: repair and trade services and their sample pros.
- `home.ts`: home help, outdoor, installs and moving, and their sample pros.

Each service has a booking type (`callout`, `visit` or `quote`), search keywords (including common misspellings and local words such as "maid", "char" or "electrition"), common problems, fixed-price jobs and a "from" price. The shapes are in `src/lib/types.ts`. To add a service, add it to one of the catalog files with a unique slug and an icon key from `src/components/service-icon.tsx`.

## Search

The "What do you need?" box is free text, not a fixed list. As you type it suggests services, common problems ("geyser leaking"), fixed-price jobs and pros, and you can always search for exactly what you typed. Matching forgives typos and half-typed words, so "electrictions", "plumer" or "mayd" still find the right service, and extra words it doesn't know ("tap brake", "garden boy") don't stop a match. A need that fits no service is posted under "Odd jobs and errands", so anything can be requested. See `src/lib/search.ts` and `src/lib/fuzzy.ts`, and the box itself in `src/components/service-search.tsx`.

## Locations

The "Where?" box is free text too. It suggests:

- Suburbs from a local list of about 110 places in the launch area (`src/lib/places.ts`), closest names first, with typos forgiven ("rondebsch"), other names ("CBD", "Stellies") and postal codes ("7700"). A typed address that names a suburb ("12 Main Road, Claremont") is placed in that suburb.
- Street addresses from [Photon](https://photon.komoot.io) (OpenStreetMap), limited to the launch area. If Photon is unreachable, suburb suggestions still work.
- Your current location, from the browser.

A picked location carries coordinates, so pros are sorted by real distance and filtered by how far each one travels. In production, swap Photon for Google Places (autocomplete plus place details); the geocoder settings are in `src/lib/config.ts`, and the box is `src/components/location-input.tsx`.

Searches travel between pages in the URL (`q`, `service`, `loc`, `lat`, `lng`, `emergency`, `sort`), built and read in `src/lib/urls.ts`.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Settings

The launch city, currency and geocoder are placeholders in `src/lib/config.ts` (Cape Town, rand, Photon). Change them there and the site follows; suburbs are in `src/lib/places.ts` and sample services and pros in `src/lib/catalog/`.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, lucide-react icons. Planned next: Supabase (Postgres, auth, storage) for jobs and pros, Google Places for addresses, and Stripe Connect for payments and payouts.
