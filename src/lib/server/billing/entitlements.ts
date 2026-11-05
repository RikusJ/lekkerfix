import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSecretClient } from "@/lib/supabase/server";
import { isEntitled, liveStatuses, type SubscriptionSummary } from "@/lib/subscriptions";
import { subscriptionsRequired } from "./settings";

// Whether a business may use the paid features: be listed (the catalog) and
// accept new requests (acceptLead). Checked on the server every time; the
// dashboard's buttons only reflect it. Until SUBSCRIPTIONS_REQUIRED is on,
// every approved business may, as before.

const COLUMNS = "business_id, status, current_period_end, grace_until, cancel_at_period_end";

type Row = {
  business_id: string | null;
  status: SubscriptionSummary["status"];
  current_period_end: string | null;
  grace_until: string | null;
  cancel_at_period_end: boolean;
};

function entitled(row: Row, now: Date) {
  return isEntitled(
    { status: row.status, paidUntil: row.current_period_end, graceUntil: row.grace_until, cancelAtPeriodEnd: row.cancel_at_period_end },
    now,
  );
}

export async function canTakeNewWork(businessId: string, now = new Date()) {
  if (!subscriptionsRequired()) return true;
  const { data, error } = await createSecretClient()
    .from("business_subscriptions")
    .select(COLUMNS)
    .eq("business_id", businessId)
    .in("status", liveStatuses);
  if (error) throw new Error(`Couldn't check the subscription: ${error.message}`);
  return ((data ?? []) as Row[]).some((row) => entitled(row, now));
}

// The businesses whose plan lets them be listed. Null when subscriptions
// aren't required yet (every approved business is listed).
export async function listableBusinessIds(db: SupabaseClient, now = new Date()): Promise<Set<string> | null> {
  if (!subscriptionsRequired()) return null;
  const ids = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("business_subscriptions")
      .select(COLUMNS)
      .in("status", ["active", "payment_failed", "past_due"])
      .not("business_id", "is", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`Couldn't load subscriptions: ${error.message}`);
    const rows = (data ?? []) as Row[];
    for (const row of rows) if (row.business_id && entitled(row, now)) ids.add(row.business_id);
    if (rows.length < 1000) return ids;
  }
}
