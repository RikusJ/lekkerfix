import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { emptyCatalog } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSecretClient } from "@/lib/supabase/server";
import { serviceIcons, type Business, type Catalog, type Listing, type PriceType, type Rating, type Service } from "@/lib/types";
import { listableBusinessIds } from "./billing/entitlements";
import { photoAddresses } from "./photos";

// Every page that shows categories, businesses or listings depends on this
// tag. Changing any of them calls updateTag(CATALOG_TAG) so the site shows
// the change straight away.
export const CATALOG_TAG = "catalog";

export type CategoryRow = {
  slug: string;
  name: string;
  pro_noun: string;
  group_slug: Service["group"];
  icon: string;
  blurb: string;
  keywords: string[];
  booking: Service["booking"];
  emergency: boolean;
  problems: string[];
};

export const CATEGORY_COLUMNS = "slug, name, pro_noun, group_slug, icon, blurb, keywords, booking, emergency, problems";

// Public columns only: no phone, email, owner or admin notes.
const BUSINESS_COLUMNS =
  "id, slug, name, contact_name, category, bio, base_label, address, lat, lng, radius_km, years_experience, languages, licence, insured_for, emergency, color, id_checked, background_checked, licence_checked, insurance_checked, approved_at, created_at";

type BusinessRow = {
  id: string;
  slug: string;
  name: string;
  contact_name: string;
  category: string;
  bio: string;
  base_label: string;
  address: string;
  lat: number | null;
  lng: number | null;
  radius_km: number;
  years_experience: number | null;
  languages: string[];
  licence: string;
  insured_for: string;
  emergency: boolean;
  color: string;
  id_checked: boolean;
  background_checked: boolean;
  licence_checked: boolean;
  insurance_checked: boolean;
  approved_at: string | null;
  created_at: string;
};

export const LISTING_COLUMNS = "id, business_id, category, name, description, price_type, price, duration";

export type ListingRow = {
  id: string;
  business_id: string;
  category: string;
  name: string;
  description: string;
  price_type: PriceType;
  price: number | null;
  duration: string;
};

const icons = new Set<string>(serviceIcons);

export function toService(row: CategoryRow): Service {
  return {
    slug: row.slug,
    name: row.name,
    pro: row.pro_noun,
    group: row.group_slug,
    icon: (icons.has(row.icon) ? row.icon : "hand-helping") as Service["icon"],
    blurb: row.blurb,
    keywords: row.keywords ?? [],
    booking: row.booking,
    emergency: row.emergency,
    problems: row.problems ?? [],
  };
}

export function toListing(row: ListingRow): Listing {
  return {
    id: row.id,
    businessId: row.business_id,
    service: row.category,
    name: row.name,
    description: row.description,
    priceType: row.price_type,
    price: row.price,
    duration: row.duration,
  };
}

// The lowest price worth showing on a card: a fixed or starting price
// first, then an hourly rate.
function lowestPrice(listings: Listing[]): Business["priceFrom"] {
  const priced = (types: PriceType[]) =>
    listings
      .filter((l) => types.includes(l.priceType) && l.price !== null)
      .sort((a, b) => (a.price ?? 0) - (b.price ?? 0))[0];
  const best = priced(["fixed", "from"]) ?? priced(["hourly"]);
  if (!best || best.price === null || best.priceType === "quote") return undefined;
  return { amount: best.price, type: best.priceType };
}

type Extras = {
  photos?: { logo: string | null; cover: string | null; photos: string[] };
  rating?: Rating;
};

function toBusiness(row: BusinessRow, listings: Listing[], active: Set<string>, extras: Extras = {}): Business {
  const services = [row.category, ...listings.map((l) => l.service)].filter(
    (slug, i, all) => active.has(slug) && all.indexOf(slug) === i,
  );
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    contactName: row.contact_name,
    service: row.category,
    services,
    bio: row.bio,
    base: row.base_label,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    radiusKm: row.radius_km,
    yearsExperience: row.years_experience,
    languages: row.languages ?? [],
    licence: row.licence,
    insuredFor: row.insured_for,
    emergency: row.emergency,
    checks: {
      id: row.id_checked,
      background: row.background_checked,
      licence: row.licence_checked,
      insurance: row.insurance_checked,
    },
    color: row.color,
    joined: row.approved_at ?? row.created_at,
    priceFrom: lowestPrice(listings),
    logo: extras.photos?.logo ?? null,
    cover: extras.photos?.cover ?? null,
    photos: extras.photos?.photos ?? [],
    rating: extras.rating ?? null,
  };
}

// Each business's average rating and number of reviews, from reviews that
// aren't hidden.
function ratings(rows: { business_id: string; rating: number }[]) {
  const sums = new Map<string, { total: number; count: number }>();
  for (const r of rows) {
    const s = sums.get(r.business_id) ?? { total: 0, count: 0 };
    s.total += r.rating;
    s.count += 1;
    sums.set(r.business_id, s);
  }
  return new Map(
    [...sums].map(([id, s]) => [id, { average: Math.round((s.total / s.count) * 10) / 10, count: s.count } satisfies Rating]),
  );
}

// Every row a query finds. Supabase answers a limited number of rows at a
// time (the Data API's Max rows, 1000 by default), so this reads page by
// page until one comes back empty. `page` reads rows from..to, in a fixed
// order.
async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<{ data: T[]; error: null } | { data: null; error: { message: string } }> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + 999);
    if (error) return { data: null, error };
    const found = (data ?? []) as T[];
    if (!found.length) return { data: rows, error: null };
    rows.push(...found);
  }
}

// Active categories, approved businesses and their active listings. Cached
// for everyone and refreshed whenever an admin or business changes them.
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) {
    cacheLife("max");
    return emptyCatalog;
  }
  cacheLife("hours");

  const db = createSecretClient();
  const [categories, businesses, listings, reviews] = await Promise.all([
    db.from("categories").select(CATEGORY_COLUMNS).eq("active", true).order("position").order("name"),
    allRows<BusinessRow>((from, to) =>
      db
        .from("businesses")
        .select(BUSINESS_COLUMNS)
        .eq("status", "approved")
        .order("approved_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    allRows<ListingRow>((from, to) =>
      db
        .from("listings")
        .select(LISTING_COLUMNS)
        .eq("active", true)
        .order("position")
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    allRows<{ business_id: string; rating: number }>((from, to) =>
      db.from("reviews").select("business_id, rating").eq("hidden", false).order("id").range(from, to),
    ),
  ]);
  const error = categories.error ?? businesses.error ?? listings.error ?? reviews.error;
  if (error) throw new Error(`Couldn't load services from Supabase: ${error.message}`);

  const services = (categories.data as CategoryRow[]).map(toService);
  const active = new Set(services.map((s) => s.slug));
  // Once subscriptions are required, only businesses whose plan is paid up
  // (or in its grace period) are listed. The daily billing check and every
  // payment refresh this list when that changes.
  const listable = await listableBusinessIds(db);
  const businessRows = (businesses.data ?? []).filter((b) => !listable || listable.has(b.id));
  const approved = new Set(businessRows.map((b) => b.id));
  const listed = (listings.data ?? [])
    .filter((l) => approved.has(l.business_id) && active.has(l.category))
    .map(toListing);
  const [photos, rated] = [await photoAddresses([...approved]), ratings(reviews.data ?? [])];

  return {
    configured: true,
    services,
    businesses: businessRows.map((row) =>
      toBusiness(
        row,
        listed.filter((l) => l.businessId === row.id),
        active,
        { photos: photos.get(row.id), rating: rated.get(row.id) },
      ),
    ),
    listings: listed,
  };
}
