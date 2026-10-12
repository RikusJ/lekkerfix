"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/server/auth";
import { readBusinessFields } from "@/lib/server/business-form";
import { MAX_LISTINGS, readListingFields, readQuoteInput } from "@/lib/server/business-dashboard";
import { insertBusiness } from "@/lib/server/businesses";
import { CATALOG_TAG, getCatalog } from "@/lib/server/catalog";
import { text, typedValues, type FormState } from "@/lib/server/form";
import { isUuid, markDone, saveQuote, withdrawQuote } from "@/lib/server/jobs";
import { createUserClient } from "@/lib/supabase/server";

// Every action checks who is signed in and works only on their own
// business. Ids from the form are only ever used as filters next to the
// business id.

const CHECK_FIELDS = "Please check the highlighted fields.";
const NO_BUSINESS = "Set up your business first.";

async function ownBusiness(next: string) {
  const account = await requireAccount(next);
  return { account, business: account.business };
}

// --- Business details --------------------------------------------------------

export async function setUpBusiness(_: FormState, form: FormData): Promise<FormState> {
  const { account, business } = await ownBusiness("/business");
  if (business) redirect("/business");

  const catalog = await getCatalog();
  const { fields, errors } = readBusinessFields(form, catalog);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  // The database makes every new business wait for approval.
  const created = await insertBusiness(await createUserClient(), account.id, fields);
  if (created.error) {
    const taken = "code" in created.error && created.error.code === "23505";
    return {
      error: taken
        ? "This account already has a business. Reload the page to see it."
        : `We couldn't save your business: ${created.error.message}`,
      values,
    };
  }
  redirect("/business?welcome=1");
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness("/business/profile");
  if (!business) return { error: NO_BUSINESS };

  const catalog = await getCatalog();
  const { fields, errors } = readBusinessFields(form, catalog);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  const db = await createUserClient();
  const { data, error } = await db.from("businesses").update({ ...fields }).eq("id", business.id).select("id");
  if (error) return { error: `We couldn't save your changes: ${error.message}`, values };
  if (!data?.length) return { error: "We couldn't save your changes. Log out, log in again and try once more.", values };

  updateTag(CATALOG_TAG);
  refresh();
  return { ok: "Your changes are saved.", values };
}

// --- Services (listings) -----------------------------------------------------

export async function saveListing(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness("/business/services");
  if (!business) return { error: NO_BUSINESS };
  const id = text(form, "id", 40);
  if (id && !isUuid(id)) return { error: "We can't find this service. It may have been deleted." };

  const catalog = await getCatalog();
  const { fields, errors } = readListingFields(form, catalog);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  const db = await createUserClient();
  if (id) {
    const { data, error } = await db
      .from("listings")
      .update(fields)
      .eq("id", id)
      .eq("business_id", business.id)
      .select("id");
    if (error) return { error: `We couldn't save this service: ${error.message}`, values };
    if (!data?.length) return { error: "We can't find this service. It may have been deleted.", values };
  } else {
    const { data, error: listError } = await db.from("listings").select("position").eq("business_id", business.id);
    if (listError) return { error: `We couldn't save this service: ${listError.message}`, values };
    const rows = (data ?? []) as { position: number }[];
    if (rows.length >= MAX_LISTINGS) {
      return { error: `You can list up to ${MAX_LISTINGS} services. Delete one you no longer offer to add this one.`, values };
    }
    // New services go to the end of the list.
    const position = rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
    const { error } = await db.from("listings").insert({ ...fields, business_id: business.id, position });
    if (error) return { error: `We couldn't save this service: ${error.message}`, values };
  }

  updateTag(CATALOG_TAG);
  redirect(`/business/services?done=${id ? "saved" : "added"}`);
}

export async function setListingActive(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  if (!business || !isUuid(id)) return;

  const db = await createUserClient();
  const { error } = await db
    .from("listings")
    .update({ active: text(form, "active", 5) === "1" })
    .eq("id", id)
    .eq("business_id", business.id);
  if (error) throw new Error(`Couldn't update the service: ${error.message}`);
  updateTag(CATALOG_TAG);
  refresh();
}

export async function moveListing(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  const direction = text(form, "direction", 5);
  if (!business || !isUuid(id) || (direction !== "up" && direction !== "down")) return;

  const db = await createUserClient();
  const { data, error } = await db
    .from("listings")
    .select("id, position")
    .eq("business_id", business.id)
    .order("position")
    .order("created_at");
  if (error) throw new Error(`Couldn't load your services: ${error.message}`);
  const rows = (data ?? []) as { id: string; position: number }[];
  const from = rows.findIndex((r) => r.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= rows.length) return;

  // Swap the two, then number the whole list 0, 1, 2... so it stays in order.
  [rows[from], rows[to]] = [rows[to], rows[from]];
  const changed = rows.flatMap((row, position) => (row.position === position ? [] : [{ id: row.id, position }]));
  const results = await Promise.all(
    changed.map((row) =>
      db.from("listings").update({ position: row.position }).eq("id", row.id).eq("business_id", business.id),
    ),
  );
  const failed = results.find((r) => r.error)?.error;
  if (failed) throw new Error(`Couldn't reorder your services: ${failed.message}`);
  updateTag(CATALOG_TAG);
  refresh();
}

export async function deleteListing(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  if (!business || !isUuid(id)) return;

  // Requests that booked it keep their own copy of the name and price.
  const db = await createUserClient();
  const { error } = await db.from("listings").delete().eq("id", id).eq("business_id", business.id);
  if (error) throw new Error(`Couldn't delete the service: ${error.message}`);
  updateTag(CATALOG_TAG);
  redirect("/business/services?done=deleted");
}

// --- Requests and quotes -----------------------------------------------------
// The helpers in src/lib/server/jobs.ts check that the request is one this
// business may see, and that the business is approved.

export async function sendQuote(_: FormState, form: FormData): Promise<FormState> {
  const jobId = text(form, "jobId", 40);
  const { business } = await ownBusiness(isUuid(jobId) ? `/business/requests/${jobId}` : "/business/requests");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(jobId)) return { error: "We can't find this request." };

  const { input, errors } = readQuoteInput(form);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  const error = await saveQuote(business, jobId, input);
  if (error) return { error, values };
  refresh();
  return { ok: "Your quote is sent. The customer sees it on their request page.", values };
}

export async function withdrawMyQuote(form: FormData) {
  const jobId = text(form, "jobId", 40);
  const { business } = await ownBusiness("/business/requests");
  if (business?.status !== "approved" || !isUuid(jobId)) return;
  await withdrawQuote(business, jobId);
  refresh();
}

export async function markJobDone(form: FormData) {
  const jobId = text(form, "jobId", 40);
  const { business } = await ownBusiness("/business/requests");
  if (!business || !isUuid(jobId)) return;
  await markDone(business, jobId);
  refresh();
}
