import type { MeResponse, Ok } from "@/lib/api/contract";
import { CHECK_FIELDS, catalogChanged, customerHandler, fail, json, readBody, signedInHandler } from "@/lib/server/api";
import { ADMIN_NOT_DELETABLE, deleteOwnAccount } from "@/lib/server/auth";
import { readCustomerDetails, saveCustomerDetails, withDetails } from "@/lib/server/customers";
import { jsonFields } from "@/lib/server/form";

// The signed-in person and their business, or a customer's saved details.
export const GET = signedInHandler(async ({ account }) => json<MeResponse>({ account }));

// Changes a customer's saved details, like /account on the website. Fields
// left out keep their current values.
export const PATCH = customerHandler(async ({ account, db }, request) => {
  const body = await readBody(request);
  const saved = account.customer;
  const current: Record<string, unknown> = {
    name: account.name,
    phone: saved?.phone ?? "",
    address: saved?.address ?? "",
    locationLabel: saved?.location.label ?? "",
    locationLat: saved?.location.lat,
    locationLng: saved?.location.lng,
  };
  // A place sent without coordinates is looked up from its name.
  if (Object.hasOwn(body, "locationLabel")) {
    delete current.locationLat;
    delete current.locationLng;
  }
  const { fields, errors } = readCustomerDetails(jsonFields({ ...current, ...body }));
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);

  if (!(await saveCustomerDetails(db, account.id, fields))) return fail(401, "Please log in again.");
  return json<MeResponse>({ account: withDetails(account, fields) });
});

// Deletes the login with its business, services and quotes, like
// /account/delete on the website. A customer's requests stay, without the
// account; the database cancels the ones not booked yet.
export const DELETE = signedInHandler(async ({ account }) => {
  if (!(await deleteOwnAccount(account))) return fail(403, ADMIN_NOT_DELETABLE);
  catalogChanged();
  return json<Ok>({ ok: true });
});
