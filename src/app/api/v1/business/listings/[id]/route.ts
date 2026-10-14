import type { ListingResponse, Ok } from "@/lib/api/contract";
import { CHECK_FIELDS, businessHandler, catalogChanged, fail, json, pathId, readBody, type IdContext } from "@/lib/server/api";
import { readListingFields } from "@/lib/server/business-dashboard";
import { getCatalog } from "@/lib/server/catalog";
import { jsonFields } from "@/lib/server/form";
import { LISTING_NOT_FOUND, deleteListing, setListingActive, updateListing } from "@/lib/server/listings";
import { problemAnswer } from "../problem";

// Saves the whole service, like the edit form. Without active, it stays
// shown or hidden as it was.
export const PUT = businessHandler(async ({ db, business }, request, context: IdContext) => {
  const id = await pathId(context, LISTING_NOT_FOUND);
  const body = await readBody(request);
  const { fields, errors } = readListingFields(jsonFields(body), await getCatalog());
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);

  const saved = await updateListing(db, business.id, id, Object.hasOwn(body, "active") ? fields : { ...fields, active: undefined });
  if ("problem" in saved) return problemAnswer(saved);
  catalogChanged();
  return json<ListingResponse>({ listing: saved.listing });
});

// Shows the service on the site or hides it.
export const PATCH = businessHandler(async ({ db, business }, request, context: IdContext) => {
  const id = await pathId(context, LISTING_NOT_FOUND);
  const { active } = await readBody(request);
  if (typeof active !== "boolean") return fail(400, CHECK_FIELDS, { active: "Choose whether to show this service." });

  const saved = await setListingActive(db, business.id, id, active);
  if ("problem" in saved) return problemAnswer(saved);
  catalogChanged();
  return json<ListingResponse>({ listing: saved.listing });
});

// Requests that booked it keep their own copy of the name and price.
export const DELETE = businessHandler(async ({ db, business }, _request, context: IdContext) => {
  const problem = await deleteListing(db, business.id, await pathId(context, LISTING_NOT_FOUND));
  if (problem) return problemAnswer(problem);
  catalogChanged();
  return json<Ok>({ ok: true });
});
