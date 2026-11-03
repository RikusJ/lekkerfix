import type { ReactNode } from "react";
import { CalendarDays, Check, Images, Inbox, LayoutDashboard, MapPin, MessageCircle, Phone, Star, Store, Tag } from "lucide-react";
import { site } from "@/lib/config";

// Drawings of the business area and a profile, for the For businesses page,
// like the product shots on Fresha's. Made of plain boxes, not screenshots,
// so they stay sharp and never go out of date. The names and prices are
// made-up examples; screen readers skip the drawings (the text beside them
// says the same).

const requests = [
  { name: "Thandi M.", job: "Burst geyser", where: "Claremont", when: "Today", tone: "bg-brand-100 text-brand-700", status: "New" },
  { name: "Pieter v. W.", job: "Leaking tap", where: "Rondebosch", when: "Tomorrow", tone: "bg-leaf-tint text-leaf-ink", status: "Booked" },
  { name: "Ayesha K.", job: "Blocked drain", where: "Wynberg", when: "Fri 31 Oct", tone: "bg-leaf-tint text-leaf-ink", status: "Booked" },
  { name: "Lindiwe N.", job: "New shower mixer", where: "Kenilworth", when: "Mon 3 Nov", tone: "bg-sand text-ink-soft", status: "Done" },
];

const menu = [
  { icon: LayoutDashboard, label: "Overview" },
  { icon: Inbox, label: "Requests", active: true },
  { icon: CalendarDays, label: "Schedule" },
  { icon: Tag, label: "Services" },
  { icon: Images, label: "Photos" },
  { icon: Store, label: "Profile" },
];

// The business area on a laptop: the menu down the side and the request list.
export function DashboardMock() {
  return (
    <div aria-hidden className="overflow-hidden rounded-[22px] border border-line bg-white text-left shadow-[0_30px_80px_-30px_rgb(146_49_16/0.45)]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <span className="grid size-7 place-items-center rounded-lg bg-brand-500 text-xs font-black text-white">L</span>
        <span className="font-bold">{site.name}</span>
        <span className="h-5 w-px bg-line" />
        <span className="text-sm font-semibold text-ink-soft">Your business</span>
        <span className="ml-auto grid size-8 place-items-center rounded-full bg-sky-600 text-xs font-bold text-white">SP</span>
      </div>
      <div className="grid grid-cols-[11rem_minmax(0,1fr)] max-md:grid-cols-1">
        <ul className="space-y-1 border-r border-line p-3 text-sm font-semibold max-md:hidden">
          {menu.map(({ icon: Icon, label, active }) => (
            <li key={label} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${active ? "bg-brand-50 text-brand-700" : "text-ink-soft"}`}>
              <Icon className="size-4" />
              {label}
            </li>
          ))}
        </ul>
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-lg font-bold">Requests</p>
            <span className="rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white">1 new</span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {requests.map((r) => (
              <li key={r.name} className="flex items-center gap-3 rounded-2xl border border-line px-3.5 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand text-xs font-bold text-ink-soft">
                  {r.name.split(" ").map((w) => w[0]).join("")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">
                    {r.job} · {r.name}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-ink-soft">
                    <MapPin className="size-3.5" />
                    {r.where} · {r.when}
                  </span>
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${r.tone}`}>{r.status}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// A new request on a phone, with Call, WhatsApp and Accept.
export function RequestPhoneMock() {
  return (
    <PhoneFrame>
      <p className="text-xs font-bold text-brand-700">New request</p>
      <p className="mt-1 text-lg font-bold leading-tight">Burst geyser</p>
      <p className="mt-1 text-xs text-ink-soft">Thandi M. · Claremont · Today</p>
      <div className="mt-3 rounded-xl bg-sand p-3 text-xs leading-relaxed text-ink-soft">
        Water is coming through the ceiling under the geyser. Mains are off.
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
        <span className="flex items-center justify-center gap-1.5 rounded-full border border-control py-2">
          <Phone className="size-3.5" /> Call
        </span>
        <span className="flex items-center justify-center gap-1.5 rounded-full border border-control py-2">
          <MessageCircle className="size-3.5" /> WhatsApp
        </span>
      </div>
      <span className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-brand-600 py-2.5 text-xs font-bold text-white">
        <Check className="size-3.5" /> Accept · est. Thu, morning
      </span>
    </PhoneFrame>
  );
}

const services = [
  { name: "Fix a leak", price: "R450" },
  { name: "Geyser replacement", price: "from R6 500" },
  { name: "Unblock a drain", price: "R550" },
];

// A business profile on a phone, the way customers compare it.
export function ProfilePhoneMock() {
  return (
    <PhoneFrame flush>
      <div className="h-24 bg-[linear-gradient(135deg,#f26b1d,#b43c0b)]" />
      <div className="px-4 pb-4">
        <span className="-mt-6 grid size-12 place-items-center rounded-2xl border-2 border-white bg-sky-600 text-sm font-black text-white">
          SP
        </span>
        <p className="mt-2 text-base font-bold leading-tight">Sipho&apos;s Plumbing</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft">
          <span className="font-bold text-ink">4.9</span>
          <span className="flex text-brand-500">
            {[0, 1, 2, 3, 4].map((i) => (
              <Star key={i} className="size-3 fill-current" />
            ))}
          </span>
          (38) · Claremont
        </p>
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-leaf-tint px-2 py-0.5 text-[11px] font-bold text-leaf-ink">
          <Check className="size-3" /> ID verified · Insured
        </p>
        <ul className="mt-3 divide-y divide-line text-xs">
          {services.map((s) => (
            <li key={s.name} className="flex items-center justify-between py-2">
              <span className="font-semibold">{s.name}</span>
              <span className="text-ink-soft">{s.price}</span>
            </li>
          ))}
        </ul>
        <span className="mt-2 flex justify-center rounded-full bg-ink py-2.5 text-xs font-bold text-white">Book now</span>
      </div>
    </PhoneFrame>
  );
}

function PhoneFrame({ flush = false, children }: { flush?: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="w-[15.5rem] rounded-[2.2rem] border-[6px] border-white bg-white text-left shadow-[0_30px_70px_-25px_rgb(146_49_16/0.5)] ring-1 ring-line"
    >
      <div className={`overflow-hidden rounded-[1.7rem] bg-white ${flush ? "" : "p-4"}`}>{children}</div>
    </div>
  );
}
