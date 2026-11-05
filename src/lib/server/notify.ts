import "server-only";
import { after } from "next/server";
import { appointmentText } from "@/lib/appointments";
import { estimateText } from "@/lib/jobs";
import { createSecretClient } from "@/lib/supabase/server";
import type { EstimatePart, Party } from "@/lib/types";
import { subscriptionsRequired } from "./billing/settings";

// Emails that tell people something happened: a new request for the
// business a customer chose, its answer and estimate for the customer, the
// appointment once it's agreed, messages between them, a moved or cancelled
// appointment, a reminder the day before (confirmed appointments only),
// completion, and complaints for the LekkerFix team. They go through Resend
// (https://resend.com) once RESEND_API_KEY is set; until then they are only
// logged. Customers who gave no email address (it's optional without an
// account) see the news on their request's page instead.
//
// Each one is sent after the answer has gone back (next/server's after()),
// so a slow or failing email never holds up or breaks the change itself.

const FROM = process.env.EMAIL_FROM?.trim() || "LekkerFix <notifications@notifications.lekkerfix.com>";
// A message is emailed unless the same person already wrote in this long,
// so a quick back-and-forth sends one email, not one per line.
const MESSAGE_QUIET_MS = 10 * 60 * 1000;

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
  business_id: string | null;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  starts_at: string | null;
  hours: number | string | null;
  estimate_start: string | null;
  estimate_end: string | null;
  estimate_part: EstimatePart | null;
  move_starts_at: string | null;
  move_note: string;
  cancel_reason: string;
  address: string;
  location_label: string;
};

const JOB_COLUMNS =
  "id, lead_id, number, title, business_id, customer_id, customer_name, customer_email, starts_at, hours, estimate_start, estimate_end, estimate_part, move_starts_at, move_note, cancel_reason, address, location_label";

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
async function businessContact(id: string | null): Promise<Contact | null> {
  if (!id) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("businesses").select("name, contact_name, email, owner_id").eq("id", id).maybeSingle();
  if (error) throw new Error(`Couldn't load the business: ${error.message}`);
  const b = data as { name: string; contact_name: string; email: string; owner_id: string } | null;
  if (!b) return null;
  const owner = await db.from("profiles").select("email").eq("id", b.owner_id).maybeSingle();
  if (owner.error) throw new Error(`Couldn't load the business owner: ${owner.error.message}`);
  const email = (owner.data as { email: string } | null)?.email || b.email;
  return email ? { name: b.name, firstName: firstName(b.contact_name), email } : null;
}

// The customer: the email they gave with the request, or their account's.
async function customerContact(job: JobRow): Promise<Contact | null> {
  let email = job.customer_email;
  if (!email && job.customer_id) {
    const db = createSecretClient();
    const { data, error } = await db.from("profiles").select("email").eq("id", job.customer_id).maybeSingle();
    if (error) throw new Error(`Couldn't load the customer: ${error.message}`);
    email = (data as { email: string } | null)?.email ?? "";
  }
  return email ? { name: job.customer_name, firstName: firstName(job.customer_name), email } : null;
}

// Everyone who can open the admin area, for complaints.
async function adminEmails() {
  const db = createSecretClient();
  const { data, error } = await db.from("profiles").select("email").eq("role", "admin");
  if (error) throw new Error(`Couldn't load admins: ${error.message}`);
  return (data as { email: string }[]).map((p) => p.email).filter(Boolean);
}

const customerLink = (job: Pick<JobRow, "id">) => `${siteUrl()}/jobs/${job.id}`;
const leadLink = (job: Pick<JobRow, "lead_id">) => `${siteUrl()}/business/requests/${job.lead_id}`;
const scheduleLink = () => `${siteUrl()}/business/schedule`;

function when(job: JobRow, iso = job.starts_at) {
  return iso ? appointmentText(iso, job.hours === null ? null : Number(job.hours)) : "the time you agreed";
}

// The business's estimate in words, or null when there is none.
function estimateOf(job: Pick<JobRow, "estimate_start" | "estimate_end" | "estimate_part">) {
  return job.estimate_start ? estimateText({ start: job.estimate_start, end: job.estimate_end, part: job.estimate_part ?? "any" }) : null;
}

function place(job: JobRow) {
  return [job.address, job.location_label].filter(Boolean).join(", ");
}

// --- The emails ----------------------------------------------------------------

// A new request, to the business the customer chose. Also tells the
// customer it's on its way, with their private link, when they gave an email.
export function newRequest(jobId: string) {
  later("new request", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [business, customer] = await Promise.all([businessContact(job.business_id), customerContact(job)]);
    if (business) {
      await sendEmail({
        to: business.email,
        subject: `${firstName(job.customer_name)} chose you: ${job.title}`,
        lines: [
          `Hi ${business.firstName},`,
          `${job.customer_name} in ${job.location_label} chose ${business.name} for "${job.title}".`,
          "Open the request to see the details and their preferred day. Accept it with a rough estimate of when you can do it (you agree the exact time with them afterwards), or let them know if you can't take it so they can choose someone else.",
        ],
        button: { label: "Open the request", url: leadLink(job) },
      });
    }
    if (customer && business) {
      await sendEmail({
        to: customer.email,
        subject: `Request #${job.number} sent to ${business.name}`,
        lines: [
          `Hi ${customer.firstName},`,
          `We've sent "${job.title}" to ${business.name}. They'll accept it with an estimate of when they can do it, or let you know if they can't help. The day you chose is your preferred day, not an appointment yet. You can message or phone them from your request.`,
          "Keep this email: the button below is your private link to the request.",
        ],
        button: { label: "Open your request", url: customerLink(job) },
      });
    }
  });
}

// The customer cancelled the request, or sent it to another business,
// before this one accepted it.
export function requestWithdrawn(jobId: string, businessId: string) {
  later("request withdrawn", async () => {
    const job = await loadJob(jobId);
    const business = await businessContact(businessId);
    if (!job || !business) return;
    await sendEmail({
      to: business.email,
      subject: `No longer needed: ${job.title}`,
      lines: [`Hi ${business.firstName},`, `${job.customer_name} no longer needs you for "${job.title}". There's nothing more to do.`],
    });
  });
}

// The business accepted the request, with an estimate: tell the customer.
// No email to the business for its own action.
export function accepted(jobId: string) {
  later("accepted", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [business, customer] = await Promise.all([businessContact(job.business_id), customerContact(job)]);
    if (!customer || !business) return;
    const estimate = estimateOf(job);
    await sendEmail({
      to: customer.email,
      subject: `Accepted: ${business.name} will do "${job.title}"`,
      lines: [
        `Hi ${customer.firstName},`,
        `${business.name} accepted your request "${job.title}".`,
        ...(estimate ? [`Their estimate: ${estimate}.`] : []),
        `This isn't an appointment yet. ${business.name} will message or call you to agree the exact day and time, and you'll see it on your request once it's set.`,
      ],
      button: { label: "Open your request", url: customerLink(job) },
    });
  });
}

// The business changed its estimate for an accepted job.
export function estimateChanged(jobId: string, before: string | null) {
  later("estimate changed", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const estimate = estimateOf(job);
    const [business, customer] = await Promise.all([businessContact(job.business_id), customerContact(job)]);
    if (!customer || !business || !estimate) return;
    await sendEmail({
      to: customer.email,
      subject: `New estimate from ${business.name}: ${estimate}`,
      lines: [
        `Hi ${customer.firstName},`,
        `${business.name} changed its estimate for "${job.title}".`,
        `New estimate: ${estimate}.${before ? ` (It was ${before}.)` : ""}`,
        "It's still an estimate, not an appointment. Message or call them to agree the exact time.",
      ],
      button: { label: "Open your request", url: customerLink(job) },
    });
  });
}

// The business entered the appointment it agreed with the customer.
export function appointmentSet(jobId: string) {
  later("appointment", async () => {
    const job = await loadJob(jobId);
    if (!job?.starts_at) return;
    const [business, customer] = await Promise.all([businessContact(job.business_id), customerContact(job)]);
    if (!customer || !business) return;
    await sendEmail({
      to: customer.email,
      subject: `Appointment confirmed: ${business.name}, ${when(job)}`,
      lines: [
        `Hi ${customer.firstName},`,
        `Your appointment with ${business.name} for "${job.title}" is confirmed for ${when(job)}.`,
        "You can add it to your calendar from your request. Need a different time? Ask for one there, or message them.",
      ],
      button: { label: "Open your request", url: customerLink(job) },
    });
  });
}

// The business handed back a job it had accepted (before an appointment):
// the customer chooses another business.
export function handedBack(jobId: string, businessId: string, reason: string) {
  later("handed back", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [customer, business] = await Promise.all([customerContact(job), businessContact(businessId)]);
    if (!customer) return;
    const name = business?.name ?? "The business you chose";
    await sendEmail({
      to: customer.email,
      subject: `${name} can no longer do your job`,
      lines: [
        `Hi ${customer.firstName},`,
        `${name} accepted "${job.title}" but can no longer do it.`,
        `The reason they gave: "${reason}"`,
        "Your request is open again. Open it to choose another business; your details are kept.",
      ],
      button: { label: "Choose another business", url: customerLink(job) },
    });
  });
}

// The business turned the request down: the customer chooses another.
export function declined(jobId: string, businessId: string, reason: string) {
  later("turned down", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [customer, business] = await Promise.all([customerContact(job), businessContact(businessId)]);
    if (!customer) return;
    const name = business?.name ?? "The business you chose";
    await sendEmail({
      to: customer.email,
      subject: `${name} can't take your request`,
      lines: [
        `Hi ${customer.firstName},`,
        `${name} can't help with "${job.title}" this time.`,
        ...(reason ? [`They said: "${reason}"`] : []),
        "Open your request to choose another business. Your details are kept, so it takes one tap.",
      ],
      button: { label: "Choose another business", url: customerLink(job) },
    });
  });
}

// A new message: tell the other side, unless the writer already wrote a
// moment ago (they were emailed then).
export function newMessage(jobId: string, businessId: string, from: Party) {
  later("message", async () => {
    const db = createSecretClient();
    const recent = await db
      .from("messages")
      .select("id")
      .eq("job_id", jobId)
      .eq("business_id", businessId)
      .eq("sender", from)
      .gte("created_at", new Date(Date.now() - MESSAGE_QUIET_MS).toISOString())
      .limit(2);
    if (recent.error) throw new Error(`Couldn't load messages: ${recent.error.message}`);
    if ((recent.data ?? []).length > 1) return;
    const job = await loadJob(jobId);
    if (!job || job.business_id !== businessId) return;
    const business = await businessContact(businessId);
    if (!business) return;
    if (from === "customer") {
      await sendEmail({
        to: business.email,
        subject: `New message from ${firstName(job.customer_name)}: ${job.title}`,
        lines: [`Hi ${business.firstName},`, `${job.customer_name} sent you a message about "${job.title}".`],
        button: { label: "Read and reply", url: leadLink(job) },
      });
      return;
    }
    const customer = await customerContact(job);
    if (customer) {
      await sendEmail({
        to: customer.email,
        subject: `New message from ${business.name}`,
        lines: [`Hi ${customer.firstName},`, `${business.name} sent you a message about "${job.title}".`],
        button: { label: "Read and reply", url: customerLink(job) },
      });
    }
  });
}

// The business marked the job completed: ask the customer to confirm it,
// or report a problem.
export function jobDone(jobId: string) {
  later("job completed", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const [customer, business] = await Promise.all([customerContact(job), businessContact(job.business_id)]);
    if (!customer || !business) return;
    await sendEmail({
      to: customer.email,
      subject: `${business.name} marked your job as completed`,
      lines: [
        `Hi ${customer.firstName},`,
        `${business.name} marked "${job.title}" as completed.`,
        "Please confirm it's done on your request, then leave a short review to help other people choose. Something not right? Report a problem there instead, and our team will look into it.",
      ],
      button: { label: "Confirm or report a problem", url: customerLink(job) },
    });
  });
}

// The customer confirmed the job is done: tell the business.
export function completionConfirmed(jobId: string) {
  later("completion confirmed", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const business = await businessContact(job.business_id);
    if (!business) return;
    await sendEmail({
      to: business.email,
      subject: `${firstName(job.customer_name)} confirmed the job is done: ${job.title}`,
      lines: [`Hi ${business.firstName},`, `${job.customer_name} confirmed that "${job.title}" is done. Thank you!`],
      button: { label: "Open the request", url: leadLink(job) },
    });
  });
}

// One side asked for a new time: tell the other side.
export function moveAsked(jobId: string, by: Party) {
  later("new time", async () => {
    const job = await loadJob(jobId);
    if (!job?.move_starts_at) return;
    const business = await businessContact(job.business_id);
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
    const business = await businessContact(job.business_id);
    const outcome = accepted
      ? `The appointment is now ${when(job)}.`
      : `The appointment stays at ${when(job)}. Message or call each other if you need to find another time.`;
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

// One side cancelled an accepted job or a confirmed appointment: tell the
// other side. (A business hands back an accepted job instead: handedBack.)
export function bookingCancelled(jobId: string, by: Party) {
  later("cancelled booking", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const business = await businessContact(job.business_id);
    const reason = job.cancel_reason ? [`The reason given: "${job.cancel_reason}"`] : [];
    const what = job.starts_at ? `the appointment for ${when(job)}` : `"${job.title}", which you had accepted`;
    if (by === "customer" && business) {
      await sendEmail({
        to: business.email,
        subject: job.starts_at ? `Cancelled: ${job.title}, ${when(job)}` : `Cancelled: ${job.title}`,
        lines: [`Hi ${business.firstName},`, `${job.customer_name} cancelled ${what}.`, ...reason],
        button: { label: "Open your requests", url: `${siteUrl()}/business/requests` },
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
          "You can ask for help again and choose another business. If this wasn't fair, you can report a problem on your request.",
        ],
        button: { label: "Ask for help again", url: `${siteUrl()}/request` },
      });
    }
  });
}

// --- Complaints --------------------------------------------------------------------

// A customer logged a complaint: tell the LekkerFix team, and confirm it to
// the customer.
export function complaintLogged(jobId: string, number: number, businessName: string) {
  later("complaint", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    for (const email of await adminEmails()) {
      await sendEmail({
        to: email,
        subject: `Complaint #${number} about ${businessName}`,
        lines: [`${job.customer_name} logged a complaint about ${businessName}, for request #${job.number} "${job.title}".`],
        button: { label: "Open the complaint", url: `${siteUrl()}/admin/complaints` },
      });
    }
    const customer = await customerContact(job);
    if (customer) {
      await sendEmail({
        to: customer.email,
        subject: `We've got your complaint #${number}`,
        lines: [
          `Hi ${customer.firstName},`,
          `Thank you for telling us about ${businessName}. Our team reads every complaint and will get back to you within 2 working days.`,
        ],
        button: { label: "Open your request", url: customerLink(job) },
      });
    }
  });
}

// The team resolved a complaint: tell the customer what they did.
export function complaintResolved(jobId: string, number: number, note: string) {
  later("complaint resolved", async () => {
    const job = await loadJob(jobId);
    if (!job) return;
    const customer = await customerContact(job);
    if (!customer) return;
    await sendEmail({
      to: customer.email,
      subject: `Your complaint #${number} is resolved`,
      lines: [`Hi ${customer.firstName},`, ...(note ? [note] : ["Our team has looked into your complaint and closed it."])],
      button: { label: "Open your request", url: customerLink(job) },
    });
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
      const [business, customer] = await Promise.all([businessContact(job.business_id), customerContact(job)]);
      if (business) {
        await sendEmail({
          to: business.email,
          subject: `Reminder: ${job.title}, ${when(job)}`,
          lines: [`Hi ${business.firstName},`, `A reminder: your appointment is ${when(job)} at ${place(job)}, for ${job.customer_name}.`],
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

// --- Subscriptions ---------------------------------------------------------------

// Emails to the business about its LekkerFix plan. PayFast also emails its
// own receipts and card notices; these say what it means on LekkerFix.

const subscriptionLink = () => `${siteUrl()}/business/subscription`;

function sastDay(iso: string | null) {
  if (!iso) return "";
  return new Date(Date.parse(iso) + 2 * 3600_000).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function planEmail(what: string, businessId: string, write: (business: Contact) => Email) {
  later(what, async () => {
    const business = await businessContact(businessId);
    if (business) await sendEmail(write(business));
  });
}

export function subscriptionStarted(businessId: string, plan: string) {
  const name = plan === "team" ? "Team" : "Solo";
  planEmail("subscription started", businessId, (b) => ({
    to: b.email,
    subject: `Your LekkerFix ${name} plan is active`,
    lines: [
      `Hi ${b.firstName},`,
      `Thank you. PayFast confirmed your first payment, and your ${name} plan for ${b.name} is active. It renews every month until you cancel it.`,
      "You can see your plan, payments and next payment date on your dashboard.",
    ],
    button: { label: "See your plan", url: subscriptionLink() },
  }));
}

export function subscriptionPaymentFailed(businessId: string, graceUntil: string | null) {
  planEmail("payment failed", businessId, (b) => ({
    to: b.email,
    subject: "Your LekkerFix payment didn't go through",
    lines: [
      `Hi ${b.firstName},`,
      `PayFast couldn't take this month's payment for ${b.name}. It will try your card again over the next few days, so make sure there's money available, or give PayFast another card.`,
      graceUntil && subscriptionsRequired()
        ? `Nothing changes for your customers until ${sastDay(graceUntil)}. If it's still unpaid by then, your business is hidden from search until it's paid. Nothing is deleted.`
        : "Your business keeps working for now. Nothing is deleted.",
    ],
    button: { label: "See your plan", url: subscriptionLink() },
  }));
}

export function subscriptionSuspended(businessId: string) {
  planEmail("subscription paused", businessId, (b) => ({
    to: b.email,
    subject: "Your LekkerFix plan is paused",
    lines: [
      `Hi ${b.firstName},`,
      subscriptionsRequired()
        ? `We didn't receive this month's payment for ${b.name}, so it's hidden from search and can't accept new requests for now. You can still finish the jobs you've accepted. Your details, services, photos and reviews are all kept.`
        : `We didn't receive this month's payment for ${b.name}, so your plan is paused. Your details, services, photos and reviews are all kept.`,
      "Choose a plan again on your dashboard to switch everything back on.",
    ],
    button: { label: "Choose a plan", url: subscriptionLink() },
  }));
}

export function subscriptionCancelling(businessId: string, paidUntil: string | null) {
  planEmail("subscription cancelled", businessId, (b) => ({
    to: b.email,
    subject: "Your LekkerFix plan is cancelled",
    lines: [
      `Hi ${b.firstName},`,
      `You cancelled the LekkerFix plan for ${b.name}. PayFast won't take any more payments.`,
      paidUntil
        ? `Everything keeps working until ${sastDay(paidUntil)}, the end of the month you've paid for. Your details are kept, and you can choose a plan again whenever you like.`
        : "Your details are kept, and you can choose a plan again whenever you like.",
    ],
    button: { label: "See your plan", url: subscriptionLink() },
  }));
}

export function subscriptionEnded(businessId: string) {
  planEmail("subscription ended", businessId, (b) => ({
    to: b.email,
    subject: "Your LekkerFix plan has ended",
    lines: [
      `Hi ${b.firstName},`,
      `The LekkerFix plan for ${b.name} has ended. Your details, services, photos and reviews are kept, and you can choose a plan again whenever you like.`,
    ],
    button: { label: "Choose a plan", url: subscriptionLink() },
  }));
}
