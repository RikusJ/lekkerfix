import type { SubscriptionResponse } from "@/lib/api/contract";
import { businessHandler, json } from "@/lib/server/api";
import { billingOverview } from "@/lib/server/billing/store";

// The business's plan, for the app to show. Read-only: plans are chosen and
// paid for on the website (see the contract).
export const GET = businessHandler(async ({ db, business }) => {
  const overview = await billingOverview(db, business);
  return json<SubscriptionResponse>({
    subscription: overview.subscription,
    activePeople: overview.activePeople,
    entitled: overview.entitled || !overview.required,
    required: overview.required,
  });
});
