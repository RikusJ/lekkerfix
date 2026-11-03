import { connection, type NextRequest } from "next/server";
import { icsFile } from "@/lib/appointments";
import { getAccount } from "@/lib/server/auth";
import { leadFor } from "@/lib/server/jobs";
import { isSupabaseConfigured } from "@/lib/supabase/env";

// The booked appointment as an .ics file, for the business's calendar
// (Apple, Outlook and most phones open it). Only for the booked business.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const missing = new Response("We can't find this appointment.", { status: 404 });
  if (!isSupabaseConfigured()) return missing;
  const business = (await getAccount())?.business;
  if (!business) return missing;
  const lead = await leadFor(business, (await params).id);
  const startsAt = lead?.appointment?.startsAt;
  if (!lead?.contact || lead.status !== "booked" || !startsAt) return missing;
  const address = [lead.contact.address, lead.location.label].filter(Boolean).join(", ");
  const file = icsFile({
    uid: lead.id,
    title: `LekkerFix: ${lead.title}`,
    startsAt,
    hours: lead.appointment?.hours ?? null,
    details: `${lead.contact.name}, ${lead.contact.phone}. Request #${lead.number}.`,
    location: address,
  });
  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="lekkerfix-${lead.number}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
