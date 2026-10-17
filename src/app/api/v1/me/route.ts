import type { MeResponse, Ok } from "@/lib/api/contract";
import { catalogChanged, fail, json, signedInHandler } from "@/lib/server/api";
import { ADMIN_NOT_DELETABLE, deleteOwnAccount } from "@/lib/server/auth";

// The signed-in person and their business.
export const GET = signedInHandler(async ({ account }) => json<MeResponse>({ account }));

// Deletes the login with its business, services and quotes, like
// /account/delete on the website.
export const DELETE = signedInHandler(async ({ account }) => {
  if (!(await deleteOwnAccount(account))) return fail(403, ADMIN_NOT_DELETABLE);
  catalogChanged();
  return json<Ok>({ ok: true });
});
