import type { ListingsResponse } from "@/lib/api/contract";
import { CHECK_FIELDS, businessHandler, catalogChanged, fail, json, pathId, readBody, type IdContext } from "@/lib/server/api";
import { LISTING_NOT_FOUND, MAX_LISTINGS, moveListing, ownListings } from "@/lib/server/listings";
import { problemAnswer } from "../../problem";

// Moves a service one place up or down the list, answered with the list.
export const POST = businessHandler(async ({ db, business }, request, context: IdContext) => {
  const id = await pathId(context, LISTING_NOT_FOUND);
  const { direction } = await readBody(request);
  if (direction !== "up" && direction !== "down") return fail(400, CHECK_FIELDS, { direction: "Choose up or down." });

  const problem = await moveListing(db, business.id, id, direction);
  if (problem) return problemAnswer(problem);
  catalogChanged();
  return json<ListingsResponse>({ listings: await ownListings(db, business.id), max: MAX_LISTINGS });
});
