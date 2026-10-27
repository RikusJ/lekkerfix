import "server-only";
import { createSecretClient } from "@/lib/supabase/server";

// A business's photos: its logo, a cover photo and up to 12 photos of its
// work. Each is a JPEG data URL in public.business_photos; the website
// serves them as images at /photos/<id> (src/app/photos/[id]/route.ts), so
// pages and the app only carry their addresses. The website and the app
// shrink photos before sending them. Only the owner (checked by the caller)
// and admins change them, with the secret key.

export type PhotoKind = "logo" | "cover" | "work";

export const MAX_WORK_PHOTOS = 12;
// The most a photo may be once encoded, matching the database's limit.
export const MAX_PHOTO_CHARS = 600_000;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export type OwnPhoto = { id: string; kind: PhotoKind; url: string };
export type OwnPhotos = { logo: OwnPhoto | null; cover: OwnPhoto | null; work: OwnPhoto[] };

export function photoUrl(id: string) {
  return `/photos/${id}`;
}

export function isPhotoKind(value: unknown): value is PhotoKind {
  return value === "logo" || value === "cover" || value === "work";
}

export function isPhotoData(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_PHOTO_CHARS && PHOTO.test(value);
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

type PhotoRow = { id: string; business_id: string; kind: PhotoKind; position: number };

// The addresses of every listed business's photos, for the catalog.
export async function photoAddresses(businessIds: string[]) {
  const byBusiness = new Map<string, { logo: string | null; cover: string | null; photos: string[] }>();
  if (!businessIds.length) return byBusiness;
  const db = createSecretClient();
  const rows: PhotoRow[] = [];
  for (let i = 0; i < businessIds.length; i += 200) {
    const { data, error } = await db
      .from("business_photos")
      .select("id, business_id, kind, position")
      .in("business_id", businessIds.slice(i, i + 200))
      .order("position")
      .order("created_at")
      .limit(5000);
    if (error) fail("Couldn't load photos", error);
    rows.push(...(data as PhotoRow[]));
  }
  for (const row of rows) {
    const entry = byBusiness.get(row.business_id) ?? { logo: null, cover: null, photos: [] };
    if (row.kind === "logo") entry.logo = photoUrl(row.id);
    else if (row.kind === "cover") entry.cover = photoUrl(row.id);
    else entry.photos.push(photoUrl(row.id));
    byBusiness.set(row.business_id, entry);
  }
  return byBusiness;
}

// One business's photos, for its owner.
export async function ownPhotos(businessId: string): Promise<OwnPhotos> {
  const db = createSecretClient();
  const { data, error } = await db
    .from("business_photos")
    .select("id, business_id, kind, position")
    .eq("business_id", businessId)
    .order("position")
    .order("created_at");
  if (error) fail("Couldn't load your photos", error);
  const rows = (data as PhotoRow[]).map((r) => ({ id: r.id, kind: r.kind, url: photoUrl(r.id) }));
  return {
    logo: rows.find((r) => r.kind === "logo") ?? null,
    cover: rows.find((r) => r.kind === "cover") ?? null,
    work: rows.filter((r) => r.kind === "work"),
  };
}

export type AddPhotoResult = { photo: OwnPhoto } | { problem: "full" | "invalid" };

// Adds a photo. A new logo or cover replaces the old one.
export async function addPhoto(businessId: string, kind: PhotoKind, dataUrl: string): Promise<AddPhotoResult> {
  if (!isPhotoData(dataUrl)) return { problem: "invalid" };
  const db = createSecretClient();
  if (kind !== "work") {
    const old = await db.from("business_photos").delete().eq("business_id", businessId).eq("kind", kind);
    if (old.error) fail("Couldn't replace the photo", old.error);
  }
  const existing = await db.from("business_photos").select("position").eq("business_id", businessId).eq("kind", kind);
  if (existing.error) fail("Couldn't load your photos", existing.error);
  const positions = (existing.data as { position: number }[]).map((p) => p.position);
  if (kind === "work" && positions.length >= MAX_WORK_PHOTOS) return { problem: "full" };
  const { data, error } = await db
    .from("business_photos")
    .insert({ business_id: businessId, kind, data_url: dataUrl, position: positions.length ? Math.max(...positions) + 1 : 0 })
    .select("id")
    .single();
  if (error) {
    // The database's own limit, reached by two uploads at once.
    if (error.code === "23514") return { problem: "full" };
    fail("Couldn't save the photo", error);
  }
  const id = (data as { id: string }).id;
  return { photo: { id, kind, url: photoUrl(id) } };
}

// False when the photo isn't this business's (or is already gone).
export async function deletePhoto(businessId: string, photoId: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("business_photos").delete().eq("business_id", businessId).eq("id", photoId).select("id");
  if (error) fail("Couldn't delete the photo", error);
  return (data ?? []).length > 0;
}

// The image itself, for /photos/<id>.
export async function photoImage(id: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("business_photos").select("data_url").eq("id", id).maybeSingle();
  if (error) fail("Couldn't load the photo", error);
  const url = (data as { data_url: string } | null)?.data_url;
  const match = url?.match(/^data:(image\/[a-z]+);base64,(.*)$/);
  return match ? { type: match[1], bytes: Buffer.from(match[2], "base64") } : null;
}
