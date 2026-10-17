import type { ListingResponse, ListingsResponse } from "@/lib/api/contract";
import { CHECK_FIELDS, businessHandler, catalogChanged, fail, json, readBody } from "@/lib/server/api";
import { readListingFields } from "@/lib/server/business-dashboard";
import { getCatalog } from "@/lib/server/catalog";
import { jsonFields } from "@/lib/server/form";
import { MAX_LISTINGS, createListing, ownListings } from "@/lib/server/listings";
import { problemAnswer } from "./problem";

// The business's services, hidden ones included, in its own order.
export const GET = businessHandler(async ({ db, business }) =>
  json<ListingsResponse>({ listings: await ownListings(db, business.id), max: MAX_LISTINGS }),
);

// Adds a service at the end of the list, shown on the site unless active
// is false.
export const POST = businessHandler(async ({ db, business }, request) => {
  const body = await readBody(request);
  const { fields, errors } = readListingFields(jsonFields({ active: true, ...body }), await getCatalog());
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);

  const created = await createListing(db, business.id, fields);
  if ("problem" in created) return problemAnswer(created);
  catalogChanged();
  return json<ListingResponse>({ listing: created.listing }, 201);
});
