"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { groups } from "@/lib/data";
import { requireAdmin } from "@/lib/server/auth";
import { stopBillingForDeletion } from "@/lib/server/billing/store";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { checked, int, slugify, text, typedValues, type FormState } from "@/lib/server/form";
import { resolveComplaint } from "@/lib/server/complaints";
import { isUuid } from "@/lib/server/jobs";
import { createSecretClient, createUserClient } from "@/lib/supabase/server";
import { serviceIcons, type BookingType, type BusinessStatus } from "@/lib/types";

// Everything the admin area changes. Each action checks the person is an
// admin first: actions can be called directly, not only from these pages.

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SOMETHING_ELSE = "Something else";

function failed(what: string, error: { message: string }): FormState {
  return { error: `${what}: ${error.message}` };
}

// --- Businesses ---------------------------------------------------------------

const statusDone: Record<BusinessStatus, string> = {
  approved: "Approved. The business is on the site now.",
  suspended: "Suspended. The business is hidden from the site.",
  pending: "Moved back to waiting. The business is hidden from the site.",
};

export async function setBusinessStatus(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const status = text(form, "status", 20) as BusinessStatus;
  if (!isUuid(id) || !Object.hasOwn(statusDone, status)) return { error: "That change isn't possible." };

  const db = await createUserClient();
  const { data, error } = await db.from("businesses").update({ status }).eq("id", id).select("id");
  if (error) return failed("Couldn't change the status", error);
  if (!data?.length) return { error: "That business no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: statusDone[status] };
}

export async function saveBusinessChecks(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  if (!isUuid(id)) return { error: "That business no longer exists." };

  const db = await createUserClient();
  const { data, error } = await db
    .from("businesses")
    .update({
      id_checked: checked(form, "id_checked"),
      background_checked: checked(form, "background_checked"),
      licence_checked: checked(form, "licence_checked"),
      insurance_checked: checked(form, "insurance_checked"),
    })
    .eq("id", id)
    .select("id");
  if (error) return failed("Couldn't save the checks", error);
  if (!data?.length) return { error: "That business no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: "Checks saved." };
}

export async function saveBusinessNote(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const note = text(form, "note", 2000);
  if (!isUuid(id)) return { error: "That business no longer exists." };

  const db = await createUserClient();
  const { data, error } = await db.from("businesses").update({ admin_note: note }).eq("id", id).select("id");
  if (error) return { ...failed("Couldn't save the note", error), values: { note } };
  if (!data?.length) return { error: "That business no longer exists." };
  refresh();
  return { ok: note ? "Note saved. The business sees it on their dashboard." : "Note removed." };
}

export async function saveBusinessSlug(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const slug = text(form, "slug", 100).toLowerCase();
  const values = { slug };
  if (!isUuid(id)) return { error: "That business no longer exists." };
  if (!SLUG.test(slug) || slug.length > 80) {
    return {
      error: "Please check the web address.",
      fields: { slug: "Use lowercase letters, numbers and single dashes, like mokoena-plumbing." },
      values,
    };
  }

  const db = await createUserClient();
  const { data, error } = await db.from("businesses").update({ slug }).eq("id", id).select("id");
  if (error?.code === "23505") {
    return { error: "Please check the web address.", fields: { slug: "Another business already uses this address." }, values };
  }
  if (error) return { ...failed("Couldn't change the web address", error), values };
  if (!data?.length) return { error: "That business no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: "Web address saved." };
}

export async function setListingActive(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const active = text(form, "active", 5) === "1";
  if (!isUuid(id)) return { error: "That service no longer exists." };

  const db = await createUserClient();
  const { data, error } = await db.from("listings").update({ active }).eq("id", id).select("id");
  if (error) return failed("Couldn't change it", error);
  if (!data?.length) return { error: "That service no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: active ? "Shown on the site." : "Hidden from the site." };
}

// Deletes the business with its services and quotes. The owner's account
// stays.
export async function deleteBusiness(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  if (!isUuid(id)) return { error: "That business no longer exists." };

  // Stop its PayFast payments first, so a deleted business is never charged.
  if (!(await stopBillingForDeletion(id))) {
    return { error: "We couldn't stop this business's subscription at PayFast. Try again in a few minutes." };
  }
  const db = await createUserClient();
  const { error } = await db.from("businesses").delete().eq("id", id);
  if (error) return failed("Couldn't delete the business", error);
  updateTag(CATALOG_TAG);
  redirect("/admin/businesses?notice=deleted");
}

// --- Services (categories) ----------------------------------------------------

const bookingTypes: BookingType[] = ["callout", "visit", "quote"];

// Keywords arrive one per line or comma separated. Search compares them in
// lowercase.
function readKeywords(form: FormData) {
  const words = text(form, "keywords", 6000)
    .split(/[\n,]+/)
    .map((w) => w.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60))
    .filter(Boolean);
  return [...new Set(words)].slice(0, 150);
}

// One problem per line, always ending with "Something else".
function readProblems(form: FormData) {
  const lines = text(form, "problems", 4000)
    .split(/\n+/)
    .map((p) => p.trim().replace(/\s+/g, " "))
    .filter((p) => p && p.toLowerCase() !== SOMETHING_ELSE.toLowerCase());
  return [...new Set(lines), SOMETHING_ELSE];
}

export async function saveService(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const original = text(form, "original", 80);
  const editing = original !== "";
  const name = text(form, "name", 200);
  const pro = text(form, "pro", 200);
  const typedSlug = text(form, "slug", 100).toLowerCase();
  const slug = editing ? original : typedSlug || slugify(name);
  const group = text(form, "group", 40);
  const icon = text(form, "icon", 40);
  const blurb = text(form, "blurb", 400).replace(/\s+/g, " ");
  const booking = text(form, "booking", 20) as BookingType;
  const problems = readProblems(form);

  const fields: Record<string, string> = {};
  if (editing && !SLUG.test(original)) return { error: "That service no longer exists." };
  if (name.length < 2 || name.length > 60) fields.name = "Use 2 to 60 characters.";
  if (pro.length < 2 || pro.length > 60) fields.pro = "Use 2 to 60 characters, like Plumber or Domestic worker.";
  if (!editing && (!SLUG.test(slug) || slug.length > 60)) {
    fields.slug = "Use lowercase letters, numbers and single dashes, like pool-services.";
  }
  if (!groups.some((g) => g.slug === group)) fields.group = "Choose a group.";
  if (!(serviceIcons as readonly string[]).includes(icon)) fields.icon = "Choose an icon.";
  if (blurb.length > 160) fields.blurb = `Keep it to 160 characters (now ${blurb.length}).`;
  if (!bookingTypes.includes(booking)) fields.booking = "Choose how it's booked.";
  if (problems.some((p) => p.length > 120)) fields.problems = "Keep each problem under 120 characters.";
  else if (problems.length > 15) fields.problems = "Use at most 14 problems, plus Something else.";

  const values = typedValues(form);
  if (Object.keys(fields).length) return { error: "Please check the highlighted fields.", fields, values };

  const row = {
    name,
    pro_noun: pro,
    group_slug: group,
    icon,
    blurb,
    keywords: readKeywords(form),
    booking,
    emergency: checked(form, "emergency"),
    problems,
    active: checked(form, "active"),
    position: int(form, "position", { min: 0, max: 100_000 }) ?? 0,
  };

  const db = await createUserClient();
  if (!editing) {
    const { error } = await db.from("categories").insert({ ...row, slug });
    if (error?.code === "23505") {
      return {
        error: "Please check the highlighted fields.",
        fields: { slug: "Another service already uses this address. Try a different one." },
        values,
      };
    }
    if (error) return { ...failed("Couldn't add the service", error), values };
    updateTag(CATALOG_TAG);
    redirect(`/admin/services/${slug}?notice=added`);
  }

  // The slug never changes: businesses and requests point at it.
  const { data, error } = await db.from("categories").update(row).eq("slug", original).select("slug");
  if (error) return { ...failed("Couldn't save the service", error), values };
  if (!data?.length) return { error: "That service no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: "Saved. The site shows the change straight away." };
}

export async function deleteService(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const slug = text(form, "slug", 80);
  if (!SLUG.test(slug)) return { error: "That service no longer exists." };

  const db = await createUserClient();
  const { error } = await db.from("categories").delete().eq("slug", slug);
  if (error?.code === "23503") {
    return {
      error:
        "Businesses, services or requests still use this, so it can't be deleted. Untick \"Show on the site\" to hide it instead.",
    };
  }
  if (error) return failed("Couldn't delete the service", error);
  updateTag(CATALOG_TAG);
  redirect("/admin/services?notice=deleted");
}

// --- Requests -----------------------------------------------------------------

// Admins can read requests but not change them through the access rules,
// so this uses the secret key, after the admin check above.
export async function cancelRequest(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  if (!isUuid(id)) return { error: "That request no longer exists." };

  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancelled_by: null,
      cancel_reason: "Cancelled by the LekkerFix team.",
      move_starts_at: null,
      move_by: null,
      move_note: "",
    })
    .eq("id", id)
    .in("status", ["open", "booked"])
    .select("id");
  if (error) return failed("Couldn't cancel the request", error);
  if (!data?.length) return { error: "Only open or booked requests can be cancelled." };
  refresh();
  return { ok: "Request cancelled." };
}

// --- Accounts -----------------------------------------------------------------

export async function setRole(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = text(form, "id", 40);
  const role = text(form, "role", 10);
  if (!isUuid(id) || (role !== "admin" && role !== "user")) return { error: "That change isn't possible." };
  if (id === me.id) return { error: "You can't change your own role." };

  const db = await createUserClient();
  // A customer login never reaches the admin area.
  if (role === "admin") {
    const { data: profile, error: readError } = await db.from("profiles").select("account_type").eq("id", id).maybeSingle();
    if (readError) return failed("Couldn't load the account", readError);
    if (profile?.account_type === "customer") {
      return { error: "Customer accounts can't be made admins. Use a separate email for the admin account." };
    }
  }
  const { data, error } = await db.from("profiles").update({ role }).eq("id", id).select("id");
  if (error) return failed("Couldn't change the role", error);
  if (!data?.length) return { error: "That account no longer exists." };
  refresh();
  return { ok: role === "admin" ? "Now an admin." : "No longer an admin." };
}

// Deletes the sign-in and, with it, their profile, business, services and
// quotes.
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = text(form, "id", 40);
  if (!isUuid(id)) return { error: "That account no longer exists." };
  if (id === me.id) return { error: "You can't delete your own account here." };

  const db = await createUserClient();
  const { data: profile, error: readError } = await db.from("profiles").select("role").eq("id", id).maybeSingle();
  if (readError) return failed("Couldn't load the account", readError);
  if (profile?.role === "admin") return { error: "Remove their admin role first." };

  const { data: owned } = await db.from("businesses").select("id").eq("owner_id", id).maybeSingle();
  if (owned && !(await stopBillingForDeletion((owned as { id: string }).id))) {
    return { error: "We couldn't stop this business's subscription at PayFast. Try again in a few minutes." };
  }
  const { error } = await createSecretClient().auth.admin.deleteUser(id);
  if (error) return failed("Couldn't delete the account", error);
  updateTag(CATALOG_TAG);
  redirect("/admin/accounts?notice=deleted");
}

// --- Reviews and complaints -------------------------------------------------------

// Hides a review that breaks the rules from the business's page, or shows
// it again.
export async function setReviewHidden(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const hidden = text(form, "hidden", 5) === "1";
  if (!isUuid(id)) return { error: "That review no longer exists." };
  const { data, error } = await createSecretClient().from("reviews").update({ hidden }).eq("id", id).select("id");
  if (error) return failed("Couldn't change the review", error);
  if (!data?.length) return { error: "That review no longer exists." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: hidden ? "Hidden from the business's page." : "Shown on the business's page again." };
}

// Closes a complaint with what the team did. The customer sees the note,
// and is emailed.
export async function resolveComplaintAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(form, "id", 40);
  const note = text(form, "note", 2000);
  const values = typedValues(form);
  if (note.length < 3) {
    return { error: "Say what you did, for the customer.", fields: { note: "Say what you did, for the customer." }, values };
  }
  if (!(await resolveComplaint(id, note))) return { error: "That complaint is already resolved, or no longer exists.", values };
  refresh();
  return { ok: "Resolved. The customer sees your note." };
}
