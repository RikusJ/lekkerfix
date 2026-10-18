import type { BusinessResponse } from "@/lib/api/contract";
import {
  CHECK_FIELDS,
  CUSTOMER_ACCOUNT,
  businessHandler,
  catalogChanged,
  fail,
  json,
  readBody,
  signedInHandler,
} from "@/lib/server/api";
import { isCustomer } from "@/lib/server/auth";
import { businessValues } from "@/lib/server/business-dashboard";
import { readBusinessFields } from "@/lib/server/business-form";
import { insertBusiness, updateBusiness } from "@/lib/server/businesses";
import { getCatalog } from "@/lib/server/catalog";
import { jsonFields } from "@/lib/server/form";

const HAS_BUSINESS = "This account already has a business.";

// Sets up a business for an account that has none yet. Like every new
// business, it waits for approval. Customer accounts can't have one.
export const POST = signedInHandler(async ({ account, db }, request) => {
  if (isCustomer(account)) return fail(403, CUSTOMER_ACCOUNT);
  if (account.business) return fail(409, HAS_BUSINESS);
  const body = await readBody(request);
  const { fields, errors } = readBusinessFields(jsonFields(body), await getCatalog());
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);

  const created = await insertBusiness(db, account.id, fields);
  if (created.error) {
    if ("code" in created.error && created.error.code === "23505") return fail(409, HAS_BUSINESS);
    throw new Error(`Couldn't set up a business: ${created.error.message}`);
  }
  return json<BusinessResponse>({ business: created.business }, 201);
});

// Changes the business's details, with the profile form's checks. Fields
// left out keep their current values.
export const PATCH = businessHandler(async ({ db, business }, request) => {
  const body = await readBody(request);
  const current = businessValues(business);
  // A place sent without coordinates is looked up from its name.
  if (Object.hasOwn(body, "baseLabel")) {
    delete current.baseLat;
    delete current.baseLng;
  }
  const { fields, errors } = readBusinessFields(jsonFields({ ...current, ...body }), await getCatalog());
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);

  const saved = await updateBusiness(db, business.id, fields);
  if (saved.error) throw new Error(`Couldn't save business ${business.id}: ${saved.error.message}`);
  if (!saved.business) return fail(404, "We can't find your business. Log out, log in again and try once more.");
  catalogChanged();
  return json<BusinessResponse>({ business: saved.business });
});
