import "server-only";
import { after } from "next/server";
import { appointmentText } from "@/lib/appointments";
import { createSecretClient } from "@/lib/supabase/server";
import type { Party } from "@/lib/types";
import { getCatalog } from "./catalog";
import { matchingBusinesses } from "./jobs";

// Emails that tell people something happened: a new request for a
// business, a quote or an answer for the customer, a confirmed, moved or
// cancelled appointment, and a reminder the day before. They go through
// Resend (https://resend.com) once RESEND_API_KEY is set; until then they
// are only logged. Customers who sent a request without an account have no
// email address, so they see the news on their request's page instead.
//
// Each one is sent after the answer has gone back (next/server's after()),
// so a slow or failing email never holds up or breaks the change itself.

const FROM = process.env.EMAIL_FROM?.trim() || "LekkerFix <notifications@notifications.lekkerfix.com>";
// A request goes to at most this many businesses by email; the rest see it
// in their requests list.
const MAX_REQUEST_EMAILS = 30;

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || "http://localhost:3000";
}

type Email = { to: string; subject: string; lines: string[]; button?: { label: string; url: string } };

function escape(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Plain, large text that reads well on an old phone.
function html({ lines, button }: Email) {
  const paragraphs = lines
    .map((line) => `<p style="margin:0 0 16px;font-size:18px;line-height:1.5;color:#2b211b">${escape(line)}</p>`)
    .join("");
  const action = button
    ? `<p style="margin:24px 0"><a href="${escape(button.url)}" style="display:inline-block;background:#B43C0B;color:#ffffff;font-size:18px;font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:12px">${escape(button.label)}</a></p>`
    : "";
  return `<div style="background:#FBF6EF;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px"><p style="margin:0 0 20px;font-size:22px;font-weight:bold;color:#B43C0B">LekkerFix</p>${paragraphs}${action}<p style="margin:24px 0 0;font-size:14px;color:#6b5d52">You get this email because you use LekkerFix.</p></div></div>`;
}

function text({ lines, button }: Email) {
  return [...lines, ...(button ? [`${button.label}: ${button.url}`] : [])].join("\n\n");
}

export async function sendEmail(email: Email) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    console.info(`Email not sent (RESEND_API_KEY isn't set): "${email.subject}" to ${email.to}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [email.to], subject: email.subject, html: html(email), text: text(email) }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`);
}

// Runs `send` after the answer has gone back, and logs anything that fails.
function later(what: string, send: () => Promise<void>) {
  const run = () => send().catch((error) => console.error(`Couldn't send the ${what} email:`, error));
  try {
    after(run);
  } catch {
    // Outside a request (a script): send straight away.
    void run();
  }
}

// --- Who to tell -------------------------------------------------------------

type JobRow = {
  id: string;
  lead_id: string;
  number: number;
  title: string;
  category: string;
  business_id: string | null;
  direct: boolean;
  lat: number | null;
  lng: number | null;
  customer_id: string | null;
  customer_name: string;
  accepted_quote_id: string | null;
  starts_at: string | null;
  hours: number | string | null;
  move_starts_at: string | null;
  move_note: string;
  cancel_reason: string;
  address: string;
  location_label: string;
};

const JOB_COLUMNS =
  "id, lead_id, number, title, category, business_id, direct, lat, lng, customer_id, customer_name, accepted_quote_id, starts_at, hours, move_starts_at, move_note, cancel_reason, address, location_label";

async function loadJob(jobId: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select(JOB_COLUMNS).eq("id", jobId).maybeSingle();
  if (error) throw new Error(`Couldn't load request ${jobId}: ${error.message}`);
  return data as JobRow | null;
}

type Contact = { name: string; firstName: string; email: string };

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

// A business's name and the email its owner logs in with, or the public
// email on its profile when the login has none.
async function businessContacts(ids: string[]) {
  const contacts = new Map<string, Contact>();
  if (!ids.length) return contacts;
  const db = createSecretClient();
  const { data, error } = await db.from("businesses").select("id, name, contact_name, email, owner_id").in("id", ids);
  if (error) throw new Error(`Couldn't load businesses: ${error.message}`);
  const rows = data as { id: string; name: string; contact_name: string; email: string; owner_id: string }[];
  const owners = await db.from("profiles").select("id, email").in("id", rows.map((b) => b.owner_id));
  if (owners.error) throw new Error(`Couldn't load business owners: ${owners.error.message}`);
  const ownerEmail = new Map((owners.data as { id: string; email: string }[]).map((p) => [p.id, p.email]));
  for (const b of rows) {
    const email = ownerEmail.get(b.owner_id) || b.email;
    if (email) contacts.set(b.id, { name: b.name, firstName: firstName(b.contact_name), email });
  }
  return contacts;
}

async function businessContact(id: string | null) {
  return id ? ((await businessContacts([id])).get(id) ?? null) : null;
}

// The customer, when the request is saved to an account with an email.
async function customerContact(job: JobRow): Promise<Contact | null> {
  if (!job.customer_id) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("profiles").select("email").eq("id", job.customer_id).maybeSingle();
  if (error) throw new Error(`Couldn't load the customer: ${error.message}`);
  const email = (data as { email: string } | null)?.email;
  return email ? { name: job.customer_name, firstName: firstName(job.customer_name), email } : null;
}

// The business the customer booked.
async function bookedBusinessId(job: JobRow) {
  if (!job.accepted_quote_id) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("quotes").select("business_id").eq("id", job.accepted_quote_id).maybeSingle();
  if (error) throw new Error(`Couldn't load the quote: ${error.message}`);
  return (data as { business_id: string } | null)?.business_id ?? null;
}

const customerLink = (job: JobRow) => `${siteUrl()}/jobs/${job.id}`;
const leadLink = (job: JobRow) => `${siteUrl()}/business/requests/${job.lead_id}`;
const scheduleLink = () => `${siteUrl()}/business/schedule`;

function when(job: JobRow, iso = job.starts_at) {
  return iso ? appointmentText(iso, job.hours === null ? null : Number(job.hours)) : "the time you agreed";
}

function place(job: JobRow) {
  return [job.address, job.location_label].filter(Boolean).join(", ");
}

// --- The emails ----------------------------------------------------------------

// A new request, to the businesses it went to.
export function newRequest(jobId: string) {
  later("new request", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const declines = await createSecretClient().from("lead_declines").select("business_id").eq("job_id", jobId);
    if (declines.error) throw new Error(`Couldn't load the request: ${declines.error.message}`);
    const declined = new Set((declines.data as { business_id: string }[]).map((d) => d.business_id));
    const ids = matchingBusinesses(await getCatalog(), job)
      .map((b) => b.id)
      .filter((id) => !declined.has(id))
      .slice(0, MAX_REQUEST_EMAILS);
    const contacts = await businessContacts(ids);
    for (const business of contacts.values()) {
      await sendEmail({
        to: business.email,
        subject: job.direct ? `${firstName(job.customer_name)} asked you directly: ${job.title}` : `New request near you: ${job.title}`,
        lines: [
          `Hi ${business.firstName},`,
          job.direct
            ? `${firstName(job.customer_name)} in ${job.location_label} asked ${business.name} for "${job.title}". Accept it with a day and time you can come, or let them know you can't take it.`
            : `Someone in ${job.location_label} needs "${job.title}". Send a quote with a day and time you can come.`,
        ],
        button: { label: "Open the request", url: leadLink(job) },
      });
    }
  });
}

// A quote, new or changed, to the customer.
export function quoteSent(jobId: string, businessId: string, updated: boolean) {
  later("quote", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [customer, business] = await Promise.all([customerContact(job), businessContact(businessId)]);
    if (!customer || !business) return;
    await sendEmail({
      to: customer.email,
      subject: `${business.name} ${updated ? "changed their quote" : "sent you a quote"}`,
      lines: [
        `Hi ${customer.firstName},`,
        `${business.name} ${updated ? "changed their quote" : "replied"} to your request "${job.title}". Open your request to see their price and the time they can come, and accept it if it suits you.`,
      ],
      button: { label: "See the quote", url: customerLink(job) },
    });
  });
}

// The customer accepted a quote: the appointment is confirmed.
export function booked(jobId: string) {
  later("booking", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const business = await businessContact(await bookedBusinessId(job));
    const customer = await customerContact(job);
    if (business) {
      await sendEmail({
        to: business.email,
        subject: `Booked: ${job.title}, ${when(job)}`,
        lines: [
          `Hi ${business.firstName},`,
          `${job.customer_name} accepted your quote. You're booked for ${when(job)} at ${place(job)}.`,
          "Their phone number and address are on the request, and the job is in your schedule.",
        ],
        button: { label: "Open your schedule", url: scheduleLink() },
      });
    }
    if (customer && business) {
      await sendEmail({
        to: customer.email,
        subject: `Confirmed: ${business.name}, ${when(job)}`,
        lines: [
          `Hi ${customer.firstName},`,
          `You're booked with ${business.name} for ${when(job)}. They have your phone number and address.`,
          "Need a different time? You can ask for one on your request.",
        ],
        button: { label: "Open your request", url: customerLink(job) },
      });
    }
  });
}

// A business turned down a request asked of it directly.
export function declined(jobId: string, businessId: string) {
  later("turned down", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [customer, business] = await Promise.all([customerContact(job), businessContact(businessId)]);
    if (!customer) return;
    const name = business?.name ?? "The business you asked";
    await sendEmail({
      to: customer.email,
      subject: `${name} can't take your request`,
      lines: [
        `Hi ${customer.firstName},`,
        `${name} can't help with "${job.title}" this time. We've sent your request to other businesses near you, and their quotes will show on your request.`,
      ],
      button: { label: "Open your request", url: customerLink(job) },
    });
    // The businesses it now goes to hear about it too.
    newRequest(jobId);
  });
}

// One side asked for a new time: tell the other side.
export function moveAsked(jobId: string, by: Party) {
  later("new time", async () => {
    const job = await loadJob(jobId);
    if (!job?.move_starts_at) return;
    const business = await businessContact(await bookedBusinessId(job));
    const newTime = when(job, job.move_starts_at);
    const note = job.move_note ? [`Their note: "${job.move_note}"`] : [];
    if (by === "customer" && business) {
      await sendEmail({
        to: business.email,
        subject: `${firstName(job.customer_name)} asked to move the appointment`,
        lines: [
          `Hi ${business.firstName},`,
          `${job.customer_name} asked to move "${job.title}" from ${when(job)} to ${newTime}.`,
          ...note,
          "Accept the new time, or keep the one you agreed.",
        ],
        button: { label: "Answer", url: leadLink(job) },
      });
    }
    const customer = by === "business" ? await customerContact(job) : null;
    if (customer && business) {
      await sendEmail({
        to: customer.email,
        subject: `${business.name} asked to move your appointment`,
        lines: [
          `Hi ${customer.firstName},`,
          `${business.name} asked to move "${job.title}" from ${when(job)} to ${newTime}.`,
          ...note,
          "Accept the new time, or keep the one you agreed.",
        ],
        button: { label: "Answer", url: customerLink(job) },
      });
    }
  });
}

// The other side answered a new time: tell the side that asked.
export function moveAnswered(jobId: string, askedBy: Party, accepted: boolean) {
  later("new time answer", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const business = await businessContact(await bookedBusinessId(job));
    const outcome = accepted
      ? `The appointment is now ${when(job)}.`
      : `The appointment stays at ${when(job)}. Call each other if you need to find another time.`;
    if (askedBy === "business" && business) {
      await sendEmail({
        to: business.email,
        subject: accepted ? `New time accepted: ${job.title}` : `New time not accepted: ${job.title}`,
        lines: [`Hi ${business.firstName},`, `${job.customer_name} ${accepted ? "accepted" : "didn't accept"} the new time. ${outcome}`],
        button: { label: "Open your schedule", url: scheduleLink() },
      });
    }
    const customer = askedBy === "customer" ? await customerContact(job) : null;
    if (customer && business) {
      await sendEmail({
        to: customer.email,
        subject: accepted ? `New time accepted by ${business.name}` : `${business.name} couldn't do the new time`,
        lines: [`Hi ${customer.firstName},`, `${business.name} ${accepted ? "accepted" : "couldn't do"} the new time. ${outcome}`],
        button: { label: "Open your request", url: customerLink(job) },
      });
    }
  });
}

// One side cancelled a booked appointment: tell the other side.
export function bookingCancelled(jobId: string, by: Party) {
  later("cancelled booking", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const business = await businessContact(await bookedBusinessId(job));
    const reason = job.cancel_reason ? [`The reason given: "${job.cancel_reason}"`] : [];
    if (by === "customer" && business) {
      await sendEmail({
        to: business.email,
        subject: `Cancelled: ${job.title}, ${when(job)}`,
        lines: [`Hi ${business.firstName},`, `${job.customer_name} cancelled the appointment for ${when(job)}.`, ...reason],
        button: { label: "Open your schedule", url: scheduleLink() },
      });
    }
    const customer = by === "business" ? await customerContact(job) : null;
    if (customer && business) {
      await sendEmail({
        to: customer.email,
        subject: `${business.name} cancelled your appointment`,
        lines: [
          `Hi ${customer.firstName},`,
          `${business.name} cancelled the appointment for "${job.title}" on ${when(job)}.`,
          ...reason,
          "You can send a new request and get quotes from other businesses.",
        ],
        button: { label: "Ask for help again", url: `${siteUrl()}/request` },
      });
    }
  });
}

// --- The day-before reminder -----------------------------------------------------

// Reminds both sides of tomorrow's appointments (in the launch city's
// time), once per appointment time. Run once a day, in the afternoon, by
// the cron job in vercel.json. Returns how many appointments it covered.
export async function sendReminders(now = new Date()) {
  const db = createSecretClient();
  // Tomorrow from 00:00 to 24:00 in South Africa (UTC+2).
  const today = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1) - 2 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const { data, error } = await db
    .from("jobs")
    .select(JOB_COLUMNS)
    .eq("status", "booked")
    .is("reminded_at", null)
    .gte("starts_at", start.toISOString())
    .lt("starts_at", end.toISOString())
    .limit(500);
  if (error) throw new Error(`Couldn't load tomorrow's appointments: ${error.message}`);
  const jobs = data as JobRow[];
  for (const job of jobs) {
    try {
      const business = await businessContact(await bookedBusinessId(job));
      const customer = await customerContact(job);
      if (business) {
        await sendEmail({
          to: business.email,
          subject: `Reminder: ${job.title}, ${when(job)}`,
          lines: [`Hi ${business.firstName},`, `A reminder: you're booked for ${when(job)} at ${place(job)}, for ${job.customer_name}.`],
          button: { label: "Open your schedule", url: scheduleLink() },
        });
      }
      if (customer && business) {
        await sendEmail({
          to: customer.email,
          subject: `Reminder: ${business.name}, ${when(job)}`,
          lines: [`Hi ${customer.firstName},`, `A reminder: ${business.name} is coming ${when(job)} for "${job.title}".`],
          button: { label: "Open your request", url: customerLink(job) },
        });
      }
      await db.from("jobs").update({ reminded_at: new Date().toISOString() }).eq("id", job.id);
    } catch (e) {
      console.error(`Couldn't send the reminder for request ${job.id}:`, e);
    }
  }
  return jobs.length;
}
