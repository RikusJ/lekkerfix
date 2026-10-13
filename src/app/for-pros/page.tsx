import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, FileText, Inbox, Link2, ListChecks, MapPin, Phone, Smartphone, Tags } from "lucide-react";
import { site } from "@/lib/config";
import { groups, servicesInGroup } from "@/lib/data";
import { getCatalog } from "@/lib/server/catalog";
import { ServiceIcon } from "@/components/service-icon";

export const metadata: Metadata = {
  title: "For pros",
  description: `List your services and prices, get requests from customers nearby and send quotes. For tradespeople, cleaners, domestic workers, gardeners and every home-service business in ${site.city}.`,
};

const features = [
  { icon: Inbox, title: "Requests near you", text: "See requests with photos and details from customers inside the distance you travel, for the services you offer." },
  { icon: Tags, title: "Your services, your prices", text: "List what you do with a fixed price, a starting price, an hourly rate or quote only. Customers can book a listed service straight away." },
  { icon: FileText, title: "Quotes from your phone", text: "Send a fixed price, an estimate, a call-out fee or a rate per visit, with a note and when you can come." },
  { icon: Phone, title: "Customer details once booked", text: "When a customer accepts your quote you get their name, number, address and access notes." },
  { icon: Link2, title: "Your own profile page", text: "A page with your services, prices, areas and the checks we've confirmed, to share on WhatsApp or your van." },
  { icon: ListChecks, title: "Everything in one list", text: "New requests, quotes you've sent and jobs you're booked for, in one place. Mark jobs done when you finish." },
];

export default async function ForProsPage() {
  const catalog = await getCatalog();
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
              List your services and prices, get requests from {site.city} homeowners near you, and send quotes from
              your phone. For tradespeople, cleaners, domestic workers, gardeners and every other home-service
              business. Free to join.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-6 py-3 font-semibold hover:bg-brand-600">
                List your business <ArrowRight className="size-4" />
              </Link>
              <Link href="/login" className="rounded-full px-6 py-3 font-semibold ring-1 ring-white/25 hover:bg-white/5">
                Log in
              </Link>
            </div>
          </div>
          <PhoneMock />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Built for small businesses</h2>
        <p className="mt-2 text-ink-soft">Made for the phone in your pocket, not a desk you never sit at.</p>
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
                {servicesInGroup(catalog, g.slug).map((s) => (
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
            <h2 className="mt-4 text-3xl font-semibold tracking-tight">Checks customers can see</h2>
            <p className="mt-3 text-ink-soft">
              Our team looks at every business before it goes live, and confirms your ID, plus your trade registration
              and insurance where your work needs them. Each check we confirm shows on your profile and on every quote
              you send.
            </p>
          </div>
          <ol className="space-y-3">
            {[
              "Sign up with your business, main service and how far you travel",
              "Add your services and prices while we review your business",
              "We get in touch to confirm your checks, then approve you",
              "Start receiving requests and sending quotes",
            ].map((s, i) => (
              <li key={s} className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-line">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="join" className="scroll-mt-20 bg-brand-500">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 text-white lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Be one of the first pros on {site.name} in {site.city}</h2>
            <p className="mt-3 text-white/85">
              From electricians and builders to domestic workers and nannies. Joining is free: create your account,
              add your services, and we&apos;ll review your business.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-brand-700 hover:bg-brand-50"
            >
              Create your business account <ArrowRight className="size-4" />
            </Link>
            <Link href="/login" className="rounded-full px-6 py-3 font-semibold ring-1 ring-white/40 hover:bg-white/10">
              Log in
            </Link>
          </div>
        </div>
      </section>
    </>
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
        <p className="mt-4 text-sm text-white/60">Good morning</p>
        <p className="text-xl font-semibold">3 new requests near you</p>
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
          Quote accepted: <span className="font-semibold text-white">Blocked kitchen drain</span>
        </div>
      </div>
    </div>
  );
}
