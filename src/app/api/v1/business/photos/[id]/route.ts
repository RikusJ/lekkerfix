import type { PhotosResponse } from "@/lib/api/contract";
import { businessHandler, catalogChanged, json, pathId, type IdContext } from "@/lib/server/api";
import { deletePhoto, ownPhotos } from "@/lib/server/photos";
import { photosResponse } from "../photos";

// Deletes one of the business's photos. Already gone is fine.
export const DELETE = businessHandler(async ({ business }, _request, context: IdContext) => {
  const id = await pathId(context, "We can't find this photo.");
  if (await deletePhoto(business.id, id)) catalogChanged();
  return json<PhotosResponse>(photosResponse(await ownPhotos(business.id)));
});
