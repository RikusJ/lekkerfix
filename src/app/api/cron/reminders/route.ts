import { connection, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { sendReminders } from "@/lib/server/notify";

// The day-before reminders, run once a day by Vercel Cron (vercel.json).
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; anything else is
// turned away, so nobody else can set off a round of emails.
export async function GET(request: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) return Response.json({ error: "Supabase isn't set up yet." }, { status: 503 });
  try {
    const appointments = await sendReminders();
    return Response.json({ ok: true, appointments });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Couldn't send the reminders." }, { status: 500 });
  }
}
