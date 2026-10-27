import type { PhotosResponse } from "@/lib/api/contract";
import { businessHandler, catalogChanged, fail, json, readBody } from "@/lib/server/api";
import { MAX_WORK_PHOTOS, addPhoto, isPhotoKind, ownPhotos } from "@/lib/server/photos";
import { photosResponse } from "./photos";

// The business's logo, cover photo and photos of its work.
export const GET = businessHandler(async ({ business }) => json<PhotosResponse>(photosResponse(await ownPhotos(business.id))));

// Adds a photo; a new logo or cover replaces the old one.
export const POST = businessHandler(async ({ business }, request) => {
  const { kind, photo } = await readBody(request);
  if (!isPhotoKind(kind)) return fail(400, "Say which kind of photo this is.", { kind: "Choose logo, cover or work." });
  const added = await addPhoto(business.id, kind, typeof photo === "string" ? photo : "");
  if ("problem" in added) {
    return added.problem === "full"
      ? fail(409, `You can show up to ${MAX_WORK_PHOTOS} photos of your work. Delete one to add another.`)
      : fail(400, "That photo is too big or isn't a JPG or PNG. Try another.", { photo: "Try another photo." });
  }
  catalogChanged();
  return json<PhotosResponse>(photosResponse(await ownPhotos(business.id)), 201);
});
