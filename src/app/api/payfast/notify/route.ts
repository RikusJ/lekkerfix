import { connection, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { handlePayfastNotification } from "@/lib/server/billing/store";

// PayFast's payment notifications (ITN) for business subscriptions: the
// notify_url of every checkout. Only this decides that a payment happened;
// the page the business returns to after paying never does. Everything is
// checked in src/lib/server/billing/store.ts before anything changes.
//
// PayFast posts a form; it needs a 200 answer, and sends the notification
// again later after any other answer.
export async function POST(request: NextRequest) {
  await connection();
  if (!isSupabaseConfigured()) return new Response("Not set up", { status: 503 });
  // Vercel sets x-real-ip to the caller's address (callers can't fake it
  // there). Behind another host, make sure it does the same.
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const body = await request.text();
  if (body.length > 20_000) return new Response("Too large", { status: 413 });
  const result = await handlePayfastNotification(body, ip);
  return new Response(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
