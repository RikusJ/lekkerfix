import { connection, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { runDailyBillingCheck } from "@/lib/server/billing/store";

// The daily subscription check, run by Vercel Cron (vercel.json): ends
// cancelled plans at the end of their month, marks unpaid ones overdue,
// pauses them when the grace period ends, drops abandoned checkouts and
// asks PayFast about overdue ones. Like /api/cron/reminders, it only runs
// with "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) return Response.json({ error: "Supabase isn't set up yet." }, { status: 503 });
  try {
    return Response.json({ ok: true, ...(await runDailyBillingCheck()) });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Couldn't run the subscription check." }, { status: 500 });
  }
}
