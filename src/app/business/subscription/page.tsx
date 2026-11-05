import type { Metadata } from "next";
import { requireBusinessAccount } from "@/lib/server/auth";
import { billingOverview, updateCardLink } from "@/lib/server/billing/store";
import { createUserClient } from "@/lib/supabase/server";
import { SetupBusiness } from "../setup-business";
import { SubscriptionView } from "./view";

export const metadata: Metadata = { title: "Subscription" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// The business's LekkerFix plan (view.tsx). PayFast tells the server about
// payments (src/app/api/payfast/notify); coming back here proves nothing.
export default async function SubscriptionPage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business/subscription");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const db = await createUserClient();
  const [params, overview, cardLink] = await Promise.all([searchParams, billingOverview(db, business), updateCardLink(business)]);
  const checkout = typeof params.checkout === "string" ? params.checkout : "";
  return <SubscriptionView business={business} overview={overview} cardLink={cardLink} checkout={checkout} />;
}
