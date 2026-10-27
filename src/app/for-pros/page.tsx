import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, IdCard, Images, Inbox, Link2, ListChecks, Phone, ShieldCheck, Tags, UserCheck } from "lucide-react";
import { site } from "@/lib/config";
import { groups, servicesInGroup } from "@/lib/data";
import { getCatalog } from "@/lib/server/catalog";
import { ServiceIcon } from "@/components/service-icon";
import { Badge, ButtonLink, Card, Section, SectionHeader, TrustLine, containerClass, signupPaths } from "@/components/ui";

export const metadata: Metadata = {
  title: "For businesses",
  description: `List your services and prices, add photos of your work, and get chosen by customers nearby. For tradespeople, cleaners, domestic workers, gardeners and every home-service business in ${site.city}.`,
};

const features = [
  { icon: Inbox, title: "Customers choose you", text: "Customers nearby compare businesses by price, photos and reviews. When they choose you, their request comes straight to you." },
  { icon: Tags, title: "Your services, your prices", text: "List what you do with a fixed price, a starting price, an hourly rate or no set price. Clear prices help customers choose you." },
  { icon: Images, title: "Photos that sell your work", text: "Add your logo, a cover photo and up to 12 photos of jobs you're proud of. They show on every card customers compare." },
  { icon: Phone, title: "Talk to customers directly", text: "You get their name, number and address with the request. Call, WhatsApp or message them, then accept with a day and time." },
  { icon: Link2, title: "Your own profile page", text: "A page with your services, prices, areas and the checks we've confirmed, to share on WhatsApp or your van." },
  { icon: ListChecks, title: "Everything in one list", text: "New requests, messages and jobs you're booked for, in one place. Mark jobs done when you finish." },
];

const joining = [
  "Sign up with your business, main service and how far you travel",
  "Add your services and prices while we review your business",
  "We get in touch to confirm your checks, then approve you",
  "Customers nearby can now choose you",
];

const questions = [
  {
    q: "Does it cost anything to join?",
    a: `No. Joining ${site.name} is free: create your account, add your services, and we'll review your business.`,
  },
  {
    q: "What do I need to sign up?",
    a: "Your business name, main service, area and mobile number. You can add your services and prices while we review your business.",
  },
  {
    q: "How do customers pay me?",
    a: "You agree on the price with the customer before any work starts, and they pay you directly once the work is done.",
  },
];

export default async function ForProsPage() {
  const catalog = await getCatalog();
  return (
    <>
      <section
        aria-labelledby="for-pros-title"
        className="bg-[radial-gradient(760px_520px_at_88%_18%,var(--color-brand-100),transparent_70%)] pb-16 pt-8 md:pb-24 md:pt-14"
      >
        <div className={`${containerClass()} grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]`}>
          <div className="min-w-0">
            <p className="text-body-sm font-bold text-brand-700">{site.name} for businesses</p>
            <h1 id="for-pros-title" className="heading-1 mt-2 max-w-[14em]">
              Spend your day on the work, not on admin.
            </h1>
            <p className="lead mt-4 max-w-[34em] text-ink-soft">
              List your services and prices, get requests from {site.city} homeowners near you, and talk to them
              directly. For tradespeople, cleaners, domestic workers, gardeners and every other home-service business.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink href={signupPaths.business.href} size="lg" icon={<ArrowRight aria-hidden />} data-testid="for-pros-signup">
                {signupPaths.business.title}
              </ButtonLink>
              <ButtonLink href="/login" variant="secondary" size="lg">
                Log in
              </ButtonLink>
            </div>
            <TrustLine className="mt-5">Free to join. We check every business before it goes live.</TrustLine>
          </div>

          <Card as="aside" panel padding="lg" aria-labelledby="joining-title">
            <h2 id="joining-title" className="heading-3">
              How joining works
            </h2>
            <ol className="mt-5 space-y-4">
              {joining.map((step, i) => (
                <li key={step} className="flex items-start gap-4">
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 text-lg font-extrabold text-white"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <span className="pt-1.5">{step}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </section>

      <Section tone="white" labelledBy="features-title">
        <SectionHeader
          id="features-title"
          title="Built for small businesses"
          intro="Made for the phone in your pocket, not a desk you never sit at."
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <Card as="li" key={title} tone="sand">
              <span className="grid size-12 place-items-center rounded-full bg-white text-brand-700" aria-hidden>
                <Icon className="size-6" />
              </span>
              <h3 className="heading-3 mt-4">{title}</h3>
              <p className="mt-2 text-ink-soft">{text}</p>
            </Card>
          ))}
        </ul>
      </Section>

      <Section tone="sand" labelledBy="checks-title">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="min-w-0">
            <h2 id="checks-title" className="heading-2">
              Checks customers can see
            </h2>
            <p className="mt-4 text-lg text-ink-soft md:text-xl">
              Our team looks at every business before it goes live, and confirms your ID, plus your trade registration
              and insurance where your work needs them. Each check we confirm shows on your profile and on every card
              customers compare.
            </p>
          </div>
          <Card panel padding="lg">
            <p className="font-bold">The checks that can show on your profile</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              <li>
                <Badge tone="leaf" icon={<IdCard aria-hidden />}>
                  ID verified
                </Badge>
              </li>
              <li>
                <Badge tone="leaf" icon={<BadgeCheck aria-hidden />}>
                  Licence checked
                </Badge>
              </li>
              <li>
                <Badge tone="leaf" icon={<ShieldCheck aria-hidden />}>
                  Insured
                </Badge>
              </li>
              <li>
                <Badge tone="leaf" icon={<UserCheck aria-hidden />}>
                  Background checked
                </Badge>
              </li>
            </ul>
            <p className="mt-4 text-body-sm text-ink-soft">Only the checks we&apos;ve confirmed are shown, and nothing we haven&apos;t.</p>
          </Card>
        </div>
      </Section>

      <Section labelledBy="services-title">
        <SectionHeader
          id="services-title"
          title="For every home service"
          intro={`If homeowners call someone for it, you can run it on ${site.name}.`}
        />
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const list = servicesInGroup(catalog, g.slug);
            if (!list.length) return null;
            return (
              <div key={g.slug} className="min-w-0">
                <h3 className="heading-3">{g.name}</h3>
                <ul className="mt-3 space-y-2">
                  {list.map((s) => (
                    <li key={s.slug} className="flex items-start gap-2.5 text-ink-soft">
                      <ServiceIcon icon={s.icon} className="mt-1 size-5 shrink-0 text-brand-600" aria-hidden />
                      {s.name}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Section>

      <Section tone="white" labelledBy="questions-title">
        <SectionHeader id="questions-title" title="Questions businesses ask" />
        <dl className="grid gap-4 md:grid-cols-3">
          {questions.map(({ q, a }) => (
            <Card key={q}>
              <dt className="heading-3">{q}</dt>
              <dd className="mt-2 text-ink-soft">{a}</dd>
            </Card>
          ))}
        </dl>
      </Section>

      <Section id="join" tone="ember" labelledBy="join-title">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
          <div className="min-w-0 max-w-[36em]">
            <h2 id="join-title" className="heading-2">
              Be one of the first businesses on {site.name} in {site.city}
            </h2>
            <p className="mt-3 text-lg md:text-xl">
              From electricians and builders to domestic workers and nannies. Joining is free: create your account, add
              your services, and we&apos;ll review your business.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-col">
            <ButtonLink href={signupPaths.business.href} variant="on-dark" size="lg">
              {signupPaths.business.title}
            </ButtonLink>
            <ButtonLink href="/login" variant="on-dark-outline" size="lg">
              Log in
            </ButtonLink>
          </div>
        </div>
      </Section>
    </>
  );
}
