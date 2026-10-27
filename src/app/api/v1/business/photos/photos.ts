import "server-only";
import type { PhotosResponse } from "@/lib/api/contract";
import { MAX_WORK_PHOTOS, type OwnPhotos } from "@/lib/server/photos";

// A business's photos as the app's API answers with them.
export function photosResponse(photos: OwnPhotos): PhotosResponse {
  const pick = (p: { id: string; url: string } | null) => (p ? { id: p.id, url: p.url } : null);
  return { logo: pick(photos.logo), cover: pick(photos.cover), work: photos.work.map((p) => ({ id: p.id, url: p.url })), maxWork: MAX_WORK_PHOTOS };
}
