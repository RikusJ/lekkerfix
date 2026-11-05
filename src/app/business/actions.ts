"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusinessAccount } from "@/lib/server/auth";
import { readBusinessFields } from "@/lib/server/business-form";
import { readAcceptInput, readListingFields } from "@/lib/server/business-dashboard";
import { insertBusiness, updateBusiness } from "@/lib/server/businesses";
import { CATALOG_TAG, getCatalog } from "@/lib/server/catalog";
import { text, typedValues, type FormState } from "@/lib/server/form";
import {
  readAppointmentInput,
  readCancelReason,
  readEstimateInput,
  readHandBack,
  readMoveAnswer,
  readMoveInput,
} from "@/lib/server/appointment-form";
import {
  acceptLead,
  handBack,
  setAppointment,
  updateEstimate,
  businessAnswerMove,
  businessCancelBooking,
  businessMove,
  businessSendMessage,
  declineLead,
  isUuid,
  markDone,
} from "@/lib/server/jobs";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { readMessage } from "@/lib/server/requests";
import * as listings from "@/lib/server/listings";
import { MAX_WORK_PHOTOS, addPhoto, deletePhoto, isPhotoKind } from "@/lib/server/photos";
import { createUserClient } from "@/lib/supabase/server";

// Every action checks who is signed in and works only on their own
// business. Ids from the form are only ever used as filters next to the
// business id. The app's API (src/app/api/v1) makes the same changes
// through the same functions in src/lib/server.

const CHECK_FIELDS = "Please check the highlighted fields.";
const NO_BUSINESS = "Set up your business first.";
const SUBSCRIPTION_NEEDED = "Your LekkerFix plan isn't active, so you can't accept new requests. Choose a plan under Subscription.";

async function ownBusiness(next: string) {
  const account = await requireBusinessAccount(next);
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

  const saved = await updateBusiness(await createUserClient(), business.id, fields);
  if (saved.error) return { error: `We couldn't save your changes: ${saved.error.message}`, values };
  if (!saved.business) return { error: "We couldn't save your changes. Log out, log in again and try once more.", values };

  updateTag(CATALOG_TAG);
  refresh();
  return { ok: "Your changes are saved.", values };
}

// --- Services (listings) -----------------------------------------------------

export async function saveListing(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness("/business/services");
  if (!business) return { error: NO_BUSINESS };
  const id = text(form, "id", 40);
  if (id && !isUuid(id)) return { error: listings.LISTING_NOT_FOUND };

  const catalog = await getCatalog();
  const { fields, errors } = readListingFields(form, catalog);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  const db = await createUserClient();
  const saved = id
    ? await listings.updateListing(db, business.id, id, fields)
    : await listings.createListing(db, business.id, fields);
  if ("problem" in saved) {
    const error =
      saved.problem === "missing"
        ? listings.LISTING_NOT_FOUND
        : saved.problem === "full"
          ? listings.LISTINGS_FULL
          : `We couldn't save this service: ${saved.message}`;
    return { error, values };
  }

  updateTag(CATALOG_TAG);
  redirect(`/business/services?done=${id ? "saved" : "added"}`);
}

export async function setListingActive(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  if (!business || !isUuid(id)) return;

  const shown = await listings.setListingActive(await createUserClient(), business.id, id, text(form, "active", 5) === "1");
  if ("problem" in shown && shown.problem === "failed") throw new Error(`Couldn't update the service: ${shown.message}`);
  updateTag(CATALOG_TAG);
  refresh();
}

export async function moveListing(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  const direction = text(form, "direction", 5);
  if (!business || !isUuid(id) || (direction !== "up" && direction !== "down")) return;

  const problem = await listings.moveListing(await createUserClient(), business.id, id, direction);
  if (problem?.problem === "missing") return;
  if (problem?.problem === "failed") throw new Error(`Couldn't reorder your services: ${problem.message}`);
  updateTag(CATALOG_TAG);
  refresh();
}

export async function deleteListing(form: FormData) {
  const { business } = await ownBusiness("/business/services");
  const id = text(form, "id", 40);
  if (!business || !isUuid(id)) return;

  const problem = await listings.deleteListing(await createUserClient(), business.id, id);
  if (problem?.problem === "failed") throw new Error(`Couldn't delete the service: ${problem.message}`);
  updateTag(CATALOG_TAG);
  redirect("/business/services?done=deleted");
}

// --- Requests -----------------------------------------------------------------
// The helpers in src/lib/server/jobs.ts check that the request was sent to
// this business, and that the business is approved.

// Accepts a request with an estimate of when the business can do it. Not an
// appointment: the two agree the exact time afterwards, and the business
// enters it (setRequestAppointment). The customer is told.
export async function acceptRequest(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness(isUuid(leadId) ? `/business/requests/${leadId}` : "/business/requests");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(leadId)) return { error: "We can't find this request." };

  const { estimate, appointment, message, errors } = readAcceptInput(form);
  const values = typedValues(form);
  if (!estimate || Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  const accepted = await acceptLead(business, leadId, estimate, message, appointment);
  if (accepted === "subscription") return { error: SUBSCRIPTION_NEEDED, values };
  if (!accepted) {
    return { error: "This request isn't waiting for you any more. Reload the page to see the latest.", values };
  }
  refresh();
  return { ok: "Accepted. The customer has your estimate. Now agree the exact time with them.", values };
}

// Changes the estimate of an accepted job, before an appointment is set.
export async function changeEstimate(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness(isUuid(leadId) ? `/business/requests/${leadId}` : "/business/requests");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(leadId)) return { error: "We can't find this request." };
  const { estimate, message, errors } = readEstimateInput(form);
  const values = typedValues(form);
  if (!estimate) return { error: CHECK_FIELDS, fields: errors, values };
  if (!(await updateEstimate(business, leadId, estimate, message))) {
    return { error: "The estimate can't change any more. Reload the page to see the latest.", values };
  }
  refresh();
  return { ok: "Estimate saved. The customer has been told.", values };
}

// Enters the appointment agreed with the customer for an accepted job.
export async function setRequestAppointment(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness(isUuid(leadId) ? `/business/requests/${leadId}` : "/business/requests");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(leadId)) return { error: "We can't find this request." };
  const { startsAt, hours, message, errors } = readAppointmentInput(form);
  const values = typedValues(form);
  if (!startsAt || Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };
  if (!(await setAppointment(business, leadId, startsAt, hours, message))) {
    return { error: "This job already has an appointment, or isn't yours any more. Reload the page to see the latest.", values };
  }
  refresh();
  return { ok: "Appointment confirmed. The customer has been told.", values };
}

// Hands back an accepted job the business can no longer do, with a reason.
export async function handBackRequest(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness("/business/requests");
  if (business?.status !== "approved" || !isUuid(leadId)) return { error: "We can't find this request." };
  const { reason, errors } = readHandBack(form);
  const values = typedValues(form);
  if (!reason) return { error: CHECK_FIELDS, fields: errors, values };
  if (!(await handBack(business, leadId, reason))) {
    return { error: "Only an accepted job without an appointment can be handed back. Reload the page to see the latest.", values };
  }
  redirect("/business/requests?done=handed-back");
}

// Turns down a request, with a reason the customer sees. They then choose
// another business.
export async function declineRequest(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness("/business/requests");
  if (business?.status !== "approved" || !isUuid(leadId)) return { error: "We can't find this request." };
  const reason = text(form, "reason", 300);
  await declineLead(business, leadId, reason);
  redirect("/business/requests?done=declined");
}

export async function sendBusinessMessage(leadId: string, body: string): Promise<{ error?: string }> {
  const { business } = await ownBusiness("/business/requests");
  if (business?.status !== "approved" || !isUuid(leadId)) return { error: "We can't find this request." };
  const message = readMessage(body);
  if (!message.ok) return { error: message.error };
  if (await overLimit("message")) return { error: TOO_MANY_MESSAGES };
  if (!(await businessSendMessage(business, leadId, message.body))) {
    return { error: "This request is closed, so new messages can't be sent." };
  }
  refresh();
  return {};
}

export async function markJobDone(form: FormData) {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness("/business/requests");
  if (!business || !isUuid(leadId)) return;
  await markDone(business, leadId);
  refresh();
}

// --- Booked appointments ------------------------------------------------------

export async function askNewTime(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness(isUuid(leadId) ? `/business/requests/${leadId}` : "/business/schedule");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(leadId)) return { error: "We can't find this request." };
  const { startsAt, note, errors } = readMoveInput(form);
  const values = typedValues(form);
  if (!startsAt) return { error: CHECK_FIELDS, fields: errors, values };
  if (!(await businessMove(business, leadId, startsAt, note))) {
    return { error: "This appointment can't be moved any more. Reload the page to see the latest.", values };
  }
  refresh();
  return { ok: "We've asked the customer. The time changes once they accept it.", values };
}

export async function answerNewTime(form: FormData) {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness("/business/schedule");
  if (!business || !isUuid(leadId)) return;
  const { accept, startsAt } = readMoveAnswer(form);
  await businessAnswerMove(business, leadId, accept, startsAt);
  refresh();
}

export async function cancelAppointment(_: FormState, form: FormData): Promise<FormState> {
  const leadId = text(form, "leadId", 40);
  const { business } = await ownBusiness(isUuid(leadId) ? `/business/requests/${leadId}` : "/business/schedule");
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(leadId)) return { error: "We can't find this request." };
  const { reason, errors } = readCancelReason(form);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };
  if (!(await businessCancelBooking(business, leadId, reason))) {
    return { error: "This appointment can't be cancelled any more. Reload the page to see the latest.", values };
  }
  refresh();
  return { ok: "The appointment is cancelled, and the customer has been told.", values };
}

// --- Photos ------------------------------------------------------------------------

export async function addBusinessPhoto(kind: string, photo: string): Promise<{ error?: string }> {
  const { business } = await ownBusiness("/business/photos");
  if (!business) return { error: NO_BUSINESS };
  if (!isPhotoKind(kind)) return { error: "Choose where the photo goes." };
  const added = await addPhoto(business.id, kind, photo);
  if ("problem" in added) {
    return {
      error:
        added.problem === "full"
          ? `You can show up to ${MAX_WORK_PHOTOS} photos of your work. Remove one to add another.`
          : "That photo is too big or isn't a JPG or PNG. Try another.",
    };
  }
  updateTag(CATALOG_TAG);
  refresh();
  return {};
}

export async function deleteBusinessPhoto(id: string): Promise<{ error?: string }> {
  const { business } = await ownBusiness("/business/photos");
  if (!business || !isUuid(id)) return { error: "We can't find that photo." };
  await deletePhoto(business.id, id);
  updateTag(CATALOG_TAG);
  refresh();
  return {};
}
