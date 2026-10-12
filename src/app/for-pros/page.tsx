import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  FileText,
  Inbox,
  Link2,
  MapPin,
  Smartphone,
  Star,
  Wallet,
} from "lucide-react";
import { formatMoney, site } from "@/lib/config";
import { groups, servicesInGroup } from "@/lib/data";
import { ServiceIcon } from "@/components/service-icon";
import { WaitlistForm } from "./waitlist-form";

export const metadata: Metadata = {
  title: "For pros",
  description: `Quotes, bookings, invoices and payments in one app for tradespeople, cleaners, domestic workers, gardeners and every home-service pro in ${site.city}.`,
};

const features = [
  { icon: Inbox, title: "Jobs near you", text: "Get requests with photos and details from customers close to where you work. Choose how far you travel, and turn on emergency alerts if you take urgent jobs." },
  { icon: FileText, title: "Quotes in 60 seconds", text: "Build a quote from your saved prices on your phone, or set fixed prices people can book straight away. Customers accept and pay in one tap." },
  { icon: CalendarDays, title: "Your calendar", text: "Every job and every weekly visit lands in your calendar with the address, access notes and travel time between jobs." },
  { icon: Wallet, title: "Get paid faster", text: "Send the invoice from the job, take card on site or by link, and get paid out the next working day." },
  { icon: Link2, title: "Your own booking link", text: "Share it with existing customers, on WhatsApp or your van. Bookings through your link are always free." },
  { icon: Star, title: "Reviews that count", text: "Every review comes from a real, paid job, so your rating actually means something." },
];

export default function ForProsPage() {
  return (
    <>
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">{site.name} for pros</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
              Spend your day on the work, not on admin.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/70">
              Quotes, bookings, invoices and payments in one app for tradespeople, cleaners, domestic workers,
              gardeners and every other home-service pro. Plus new customers from {site.city} homeowners who need help
              today.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#join" className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-6 py-3 font-semibold hover:bg-brand-600">
                Apply to join <ArrowRight className="size-4" />
              </a>
              <a href="#pricing" className="rounded-full px-6 py-3 font-semibold ring-1 ring-white/25 hover:bg-white/5">
                See pricing
              </a>
            </div>
          </div>
          <PhoneMock />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Everything a small business needs</h2>
        <p className="mt-2 text-ink-soft">Built for the phone in your pocket, not a desk you never sit at.</p>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-line p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="text-3xl font-semibold tracking-tight">For every home service</h2>
        <p className="mt-2 text-ink-soft">If homeowners call someone for it, you can run it on {site.name}.</p>
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <div key={g.slug}>
              <h3 className="font-semibold">{g.name}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {servicesInGroup(g.slug).map((s) => (
                  <li
                    key={s.slug}
                    className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1.5 text-sm text-ink-soft"
                  >
                    <ServiceIcon icon={s.icon} className="size-4 text-brand-600" />
                    {s.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 lg:grid-cols-2">
          <div>
            <BadgeCheck className="size-8 text-emerald-600" />
            <h2 className="mt-4 text-3xl font-semibold tracking-tight">The verified badge customers look for</h2>
            <p className="mt-3 text-ink-soft">
              We check your ID and run a criminal record check, plus your trade registration and insurance where your
              work needs them. Then we show it on every quote you send. Customers choose verified pros first, so you win
              more of the jobs you quote on.
            </p>
          </div>
          <ol className="space-y-3">
            {[
              "Sign up, choose your services and how far you travel",
              "Upload your ID, plus any trade registration and insurance",
              "We verify you within 2 working days",
              "Start receiving jobs and sending quotes",
            ].map((s, i) => (
              <li key={s} className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-line">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Simple pricing. No lead fees for jobs you don&apos;t win.</h2>
        <p className="mt-2 text-ink-soft">You only pay when {site.name} brings you a new customer who books.</p>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Plan
            name="Solo"
            price="Free"
            note="For one pro"
            highlight
            items={[
              "All tools: quotes, calendar, invoices, payments",
              "Your own booking link, free bookings forever",
              "Profile on the marketplace with verified badge",
              "100 free customer text messages a month",
            ]}
          />
          <Plan
            name="Team"
            price={`${formatMoney(199)}`}
            unit="per team member / month"
            note="For teams and agencies"
            items={[
              "Everything in Solo",
              "Assign jobs to your team and see where they are",
              "Team calendar and timesheets",
              "Reports on revenue and quotes won",
            ]}
          />
        </div>
        <div className="mt-6 grid gap-4 rounded-2xl bg-canvas p-6 text-sm sm:grid-cols-3">
          <Fee title="New customer from the marketplace" value="10% of the first job" detail={`Capped at ${formatMoney(350)}. Repeat jobs from them are free.`} />
          <Fee title="Customers from your own link" value="Free" detail="No commission, ever." />
          <Fee title="Card payments" value="2.9% + R2" detail="Paid out the next working day." />
        </div>
      </section>

      <section id="join" className="scroll-mt-20 bg-brand-500">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 text-white lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Join the first pros on {site.name} in {site.city}</h2>
            <p className="mt-3 text-white/85">
              Customers are booking every home service on {site.name} now, from electricians and builders to domestic
              workers and nannies. Pros who join this year pay no marketplace fees for their first three months.
            </p>
          </div>
          <WaitlistForm />
        </div>
      </section>
    </>
  );
}

function Plan({
  name,
  price,
  unit,
  note,
  items,
  highlight = false,
}: {
  name: string;
  price: string;
  unit?: string;
  note: string;
  items: string[];
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-3xl p-8 ${highlight ? "bg-ink text-white" : "ring-1 ring-line"}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{name}</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${highlight ? "bg-white/10" : "bg-canvas text-ink-soft"}`}>{note}</span>
      </div>
      <p className="mt-4 text-4xl font-semibold">
        {price}
        {unit && <span className={`ml-2 text-sm font-normal ${highlight ? "text-white/60" : "text-ink-soft"}`}>{unit}</span>}
      </p>
      <ul className="mt-6 space-y-3 text-sm">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <Check className={`size-5 shrink-0 ${highlight ? "text-brand-500" : "text-emerald-600"}`} /> {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fee({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div>
      <p className="text-ink-soft">{title}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="text-ink-soft">{detail}</p>
    </div>
  );
}

function PhoneMock() {
  const jobs = [
    { title: "Geyser leaking", where: "Rondebosch · 2.1 km", tag: "Emergency", tagClass: "bg-red-500/15 text-red-300" },
    { title: "Blocked kitchen drain", where: "Observatory · 0.8 km", tag: "Today", tagClass: "bg-white/10 text-white/80" },
    { title: "Low water pressure", where: "Claremont · 3.4 km", tag: "This week", tagClass: "bg-white/10 text-white/80" },
  ];
  return (
    <div className="mx-auto w-full max-w-xs rounded-[2.5rem] bg-white/5 p-3 ring-1 ring-white/15" aria-hidden>
      <div className="rounded-[2rem] bg-[#1b2232] p-5">
        <div className="flex items-center justify-between text-xs text-white/50">
          <span className="inline-flex items-center gap-1">
            <Smartphone className="size-3.5" /> {site.name} Pro
          </span>
          <span>09:41</span>
        </div>
        <p className="mt-4 text-sm text-white/60">Good morning, Thabo</p>
        <p className="text-xl font-semibold">3 new jobs near you</p>
        <ul className="mt-4 space-y-2">
          {jobs.map((j) => (
            <li key={j.title} className="rounded-2xl bg-white/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{j.title}</p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${j.tagClass}`}>{j.tag}</span>
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-white/50">
                <MapPin className="size-3" /> {j.where}
              </p>
              <div className="mt-2 flex gap-2">
                <span className="flex-1 rounded-full bg-brand-500 py-1.5 text-center text-xs font-semibold">Send quote</span>
                <span className="rounded-full px-3 py-1.5 text-xs text-white/60 ring-1 ring-white/15">Pass</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-2xl bg-emerald-500/15 p-3 text-xs text-emerald-200">
          Paid out yesterday: <span className="font-semibold text-white">{formatMoney(4860)}</span>
        </div>
      </div>
    </div>
  );
}
