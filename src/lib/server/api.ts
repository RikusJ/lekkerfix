import "server-only";
import { revalidateTag } from "next/cache";
import { connection, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiError } from "@/lib/api/contract";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Account, OwnBusiness } from "@/lib/types";
import { getAccountFromToken, isCustomer } from "./auth";
import { CATALOG_TAG } from "./catalog";
import { isUuid } from "./jobs";

// Building blocks for the Android app's JSON API (src/app/api/v1), which
// src/lib/api/contract.ts describes. CORS headers are added in src/proxy.ts.

export const CHECK_FIELDS = "Please check the highlighted fields.";
const SERVER_ERROR = "Something went wrong. Please try again.";
const NOT_SET_UP = "LekkerFix isn't connected to its database yet. Please try again later.";
const LOG_IN_AGAIN = "Please log in again.";
const NO_BUSINESS = "Set up your business first.";
export const CUSTOMER_ACCOUNT = "This is a customer account. Business screens are for businesses on LekkerFix.";
const NOT_CUSTOMER = "This is for customer accounts. Log in with the account you use to ask for help.";

// Six photos of up to 400 KB each, with room to spare, like the website's
// server actions.
const MAX_BODY_BYTES = 4 * 1024 * 1024;

export function json<T>(data: T, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(status: number, error: string, fields?: Record<string, string>) {
  const body: ApiError = fields && Object.keys(fields).length ? { error, fields } : { error };
  return json(body, status);
}

// Ends a handler early with an error answer, from inside a helper.
class Stop extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// Wraps a route handler: never prerendered or cached, 503 until Supabase is
// set up, and a plain message instead of internal details when something
// breaks (the details go to the server log).
export function handler<C>(run: (request: NextRequest, context: C) => Promise<Response>) {
  return async (request: NextRequest, context: C) => {
    await connection();
    if (!isSupabaseConfigured()) return fail(503, NOT_SET_UP);
    try {
      return await run(request, context);
    } catch (error) {
      if (error instanceof Stop) return fail(error.status, error.message);
      console.error(error);
      return fail(500, SERVER_ERROR);
    }
  };
}

export type SignedIn = { account: Account; db: SupabaseClient };

// The access token in "Authorization: Bearer <token>", or "".
function bearer(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  return /^Bearer\s+(\S+)$/i.exec(header.trim())?.[1] ?? "";
}

// For endpoints that need "Authorization: Bearer <access token>". `db` acts
// as that person, so row level security applies.
export function signedInHandler<C>(run: (me: SignedIn, request: NextRequest, context: C) => Promise<Response>) {
  return handler<C>(async (request, context) => {
    const me = await getAccountFromToken(bearer(request));
    if (!me) return fail(401, LOG_IN_AGAIN);
    return run(me, request, context);
  });
}

// For endpoints about the signed-in person's own business. Customer
// accounts get a 403, never "Set up your business".
export function businessHandler<C>(
  run: (me: SignedIn & { business: OwnBusiness }, request: NextRequest, context: C) => Promise<Response>,
) {
  return signedInHandler<C>(async (me, request, context) => {
    if (isCustomer(me.account)) return fail(403, CUSTOMER_ACCOUNT);
    const business = me.account.business;
    if (!business) return fail(404, NO_BUSINESS);
    return run({ ...me, business }, request, context);
  });
}

// For endpoints about a signed-in customer's own account and requests.
// Business and admin accounts get a 403.
export function customerHandler<C>(run: (me: SignedIn, request: NextRequest, context: C) => Promise<Response>) {
  return signedInHandler<C>(async (me, request, context) => {
    if (!isCustomer(me.account)) return fail(403, NOT_CUSTOMER);
    return run(me, request, context);
  });
}

// The signed-in person, for endpoints anyone can use (sending a request).
// Null without a token, and also with one that has expired or can't be
// checked right now: these never fail because of a stale login.
export async function optionalAccount(request: NextRequest): Promise<SignedIn | null> {
  const token = bearer(request);
  if (!token) return null;
  try {
    return await getAccountFromToken(token);
  } catch (error) {
    console.error(error);
    return null;
  }
}

export type IdContext = { params: Promise<{ id: string }> };

// The :id in the path, or a 404 answer when it can't be one.
export async function pathId(context: IdContext, missing: string) {
  const { id } = await context.params;
  if (!isUuid(id)) throw new Stop(404, missing);
  return id;
}

// The request's JSON body as an object. Anything else is a 400, and a body
// over MAX_BODY_BYTES a 413, without reading the rest of it.
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const tooBig = new Stop(413, "That's too much to send at once. Try fewer or smaller photos.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw tooBig;
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw tooBig;
      }
      chunks.push(value);
    }
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Stop(400, "Send the details as a JSON object.");
  return body as Record<string, unknown>;
}

// Shows a change to businesses or listings on the website (and in the
// app's catalog) straight away.
export function catalogChanged() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
}
