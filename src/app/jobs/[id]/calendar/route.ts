import { connection, type NextRequest } from "next/server";
import { icsFile } from "@/lib/appointments";
import { getCustomerJob } from "@/lib/server/jobs";
import { isSupabaseConfigured } from "@/lib/supabase/env";

// The customer's booked appointment as an .ics file. The request's id is
// the private link, as on its page.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const missing = new Response("We can't find this appointment.", { status: 404 });
  if (!isSupabaseConfigured()) return missing;
  const job = await getCustomerJob((await params).id, false);
  const business = job?.business;
  const startsAt = job?.appointment?.startsAt;
  if (!job || job.status !== "booked" || !business || !startsAt) return missing;
  const file = icsFile({
    uid: job.id,
    title: `${business.name}: ${job.title}`,
    startsAt,
    hours: job.appointment?.hours ?? null,
    details: `${business.contactName}${business.phone ? `, ${business.phone}` : ""}. LekkerFix request #${job.number}.`,
    location: [job.address, job.location.label].filter(Boolean).join(", "),
  });
  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="lekkerfix-${job.number}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
