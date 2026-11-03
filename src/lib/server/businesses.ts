import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnBusiness, OwnListing } from "@/lib/types";
import { LISTING_COLUMNS, toListing, type ListingRow } from "./catalog";
import { slugify } from "./form";

export const OWN_BUSINESS_COLUMNS =
  "id, owner_id, slug, name, contact_name, phone, email, category, bio, base_label, address, lat, lng, radius_km, years_experience, languages, licence, insured_for, emergency, color, status, id_checked, background_checked, licence_checked, insurance_checked, admin_note, approved_at, created_at";

export type OwnBusinessRow = {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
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
  status: OwnBusiness["status"];
  id_checked: boolean;
  background_checked: boolean;
  licence_checked: boolean;
  insurance_checked: boolean;
  admin_note: string;
  approved_at: string | null;
  created_at: string;
};

export function toOwnBusiness(row: OwnBusinessRow): OwnBusiness {
  return {
    id: row.id,
    ownerId: row.owner_id,
    slug: row.slug,
    name: row.name,
    contactName: row.contact_name,
    phone: row.phone,
    email: row.email,
    service: row.category,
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
    color: row.color,
    status: row.status,
    checks: {
      id: row.id_checked,
      background: row.background_checked,
      licence: row.licence_checked,
      insurance: row.insurance_checked,
    },
    note: row.admin_note,
    approvedAt: row.approved_at,
    createdAt: row.created_at,
  };
}

export const OWN_LISTING_COLUMNS = `${LISTING_COLUMNS}, active, position`;

export type OwnListingRow = ListingRow & { active: boolean; position: number };

export function toOwnListing(row: OwnListingRow): OwnListing {
  return { ...toListing(row), active: row.active, position: row.position };
}

// Avatar colours for new businesses. Listed in full so Tailwind keeps them.
export const AVATAR_COLORS = [
  "bg-orange-500",
  "bg-sky-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-rose-600",
  "bg-amber-600",
  "bg-teal-600",
  "bg-indigo-600",
];

export type BusinessFields = {
  name: string;
  contact_name: string;
  phone: string;
  email: string;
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
};

// Creates a business with a web address made from its name, adding a
// number when the name is taken ("mokoena-plumbing-2"). Sign-up passes the
// secret key's client; setting up a business later passes the owner's own.
export async function insertBusiness(db: SupabaseClient, ownerId: string, fields: BusinessFields) {
  const base = slugify(fields.name);
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  for (let attempt = 0; attempt < 6; attempt++) {
    const slug =
      attempt === 0 ? base : attempt < 5 ? `${base}-${attempt + 1}` : `${base}-${Math.random().toString(36).slice(2, 7)}`;
    const { data, error } = await db
      .from("businesses")
      .insert({ ...fields, owner_id: ownerId, slug, color })
      .select(OWN_BUSINESS_COLUMNS)
      .single();
    if (!error) return { business: toOwnBusiness(data as unknown as OwnBusinessRow), error: null };
    // Another business has this address: try the next one. Any other
    // problem, including this owner already having a business, stops here.
    if (error.code !== "23505" || !/slug/.test(error.message)) return { business: null, error };
  }
  return { business: null, error: { message: "Couldn't find a free web address for this business name." } };
}

// Saves an owner's changes to their business, as the owner: database
// triggers keep the status, checks and web address as they were. The
// business is null when row level security hides it from this person.
export async function updateBusiness(db: SupabaseClient, businessId: string, fields: BusinessFields) {
  const { data, error } = await db.from("businesses").update({ ...fields }).eq("id", businessId).select(OWN_BUSINESS_COLUMNS);
  if (error) return { business: null, error };
  const row = (data as unknown as OwnBusinessRow[] | null)?.[0];
  return { business: row ? toOwnBusiness(row) : null, error: null };
}
