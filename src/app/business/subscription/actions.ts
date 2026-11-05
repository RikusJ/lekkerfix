"use server";

import { refresh } from "next/cache";
import { requireBusinessAccount } from "@/lib/server/auth";
import {
  addPerson,
  cancelOwnSubscription,
  changeOwnPlan,
  peopleOf,
  removePerson,
  setPersonActive,
  startCheckout,
  type CheckoutForm,
} from "@/lib/server/billing/store";
import { text, type FormState } from "@/lib/server/form";
import { isUuid } from "@/lib/server/jobs";
import { getPlan, isPlanCode } from "@/lib/subscriptions";
import { createUserClient } from "@/lib/supabase/server";

// The subscription page's actions. Each one checks who is signed in and
// works only on their own business; whether a payment happened is only
// ever decided by PayFast's notification (src/app/api/payfast/notify).

const NO_BUSINESS = "Set up your business first.";

async function ownBusiness() {
  const account = await requireBusinessAccount("/business/subscription");
  return { account, business: account.business };
}

async function activePeople(businessId: string) {
  const people = await peopleOf(await createUserClient(), businessId);
  return 1 + people.filter((p) => p.active).length;
}

export type CheckoutState = FormState & { checkout?: CheckoutForm };

// Starts PayFast's checkout for the chosen plan: the page posts the signed
// form to PayFast, where the business pays. Nothing is active until PayFast
// confirms the payment to the server.
export async function choosePlan(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  const { account, business } = await ownBusiness();
  if (!business) return { error: NO_BUSINESS };
  const plan = text(form, "plan", 10);
  if (!isPlanCode(plan)) return { error: "Choose Solo or Team." };
  const started = await startCheckout(business, { name: account.name, email: account.email }, plan, await activePeople(business.id));
  if ("error" in started) return { error: started.error };
  return { checkout: started.form };
}

export async function changePlan(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness();
  if (!business) return { error: NO_BUSINESS };
  const plan = text(form, "plan", 10);
  if (!isPlanCode(plan)) return { error: "Choose Solo or Team." };
  const changed = await changeOwnPlan(business, plan, await activePeople(business.id));
  if ("error" in changed) return { error: changed.error };
  refresh();
  const name = getPlan(plan)?.name;
  return {
    ok:
      changed.when === "now"
        ? `You're on ${name} now. The new price is taken from your next payment.`
        : `You'll move to ${name} at your next payment. Until then nothing changes.`,
  };
}

export async function cancelPlan(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness();
  if (!business) return { error: NO_BUSINESS };
  const reason = text(form, "reason", 300);
  const problem = await cancelOwnSubscription(business, reason || "Cancelled by the business");
  if (problem) return { error: problem };
  refresh();
  return { ok: "Your plan is cancelled. PayFast won't take any more payments." };
}

// --- People ------------------------------------------------------------------

export async function addTeamMember(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness();
  if (!business) return { error: NO_BUSINESS };
  const name = text(form, "name", 80);
  const role = text(form, "role", 60);
  if (name.length < 2) {
    return { error: "Please check the highlighted fields.", fields: { name: "Type their name (at least 2 letters)." }, values: { name, role } };
  }
  const problem = await addPerson(await createUserClient(), business.id, name, role);
  if (problem) return { error: problem, values: { name, role } };
  refresh();
  return { ok: `${name} is added.` };
}

export async function setTeamMemberActive(_: FormState, form: FormData): Promise<FormState> {
  const { business } = await ownBusiness();
  const id = text(form, "id", 40);
  if (!business) return { error: NO_BUSINESS };
  if (!isUuid(id)) return { error: "We can't find that person. Reload the page." };
  const problem = await setPersonActive(await createUserClient(), business.id, id, text(form, "active", 5) === "1");
  if (problem) return { error: problem };
  refresh();
  return {};
}

export async function removeTeamMember(form: FormData) {
  const { business } = await ownBusiness();
  const id = text(form, "id", 40);
  if (!business || !isUuid(id)) return;
  await removePerson(await createUserClient(), business.id, id);
  refresh();
}
