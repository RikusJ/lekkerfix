// The signed-in business's home: the website's /business overview and
// /business/requests on one screen. Where the business stands, the
// requests in tabs, what's left to set up, and links to services, profile
// and account. Once approved, requests come first: they're what owners
// open the app for.
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { router } from "expo-router";
import {
  ArrowUpRight,
  Ban,
  CalendarCheck,
  Handshake,
  CalendarDays,
  Circle,
  CircleCheck,
  CreditCard,
  Hourglass,
  Images,
  Inbox,
  Mail,
  PartyPopper,
  Archive,
  Store,
  Tag,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import type { LeadsResponse, SubscriptionResponse } from "@shared/api/contract";
import { site } from "@shared/config";
import { getService } from "@shared/data";
import { getPlan, subscriptionLabel } from "@shared/subscriptions";
import type { Account, OwnBusiness, OwnListing } from "@shared/types";
import { Badge, Button, Card, EmptyState, ErrorView, Heading, LoadingView, Notice, Screen, Text, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, proHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { AdminNote } from "./admin";
import type { Flash } from "./flash";
import { LeadList } from "./lead-card";
import { LeadTabs } from "./lead-tabs";
import { useOnForeground, useResource } from "./use-resource";

export function Dashboard({ account, business, flash }: { account: Account; business: OwnBusiness; flash: Flash | null }) {
  const { refreshAccount } = useAuth();
  const catalog = useCatalog();
  const leads = useResource(api.getLeads);
  const listings = useResource(api.getListings);
  const photos = useResource(api.getPhotos);
  const plan = useResource(api.getSubscription);
  const [refreshing, setRefreshing] = useState(false);
  const service = getService(catalog, business.service);
  // Back in front: pick up an approval (or a pause) as well as new requests.
  useOnForeground(() => void refreshAccount());

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([refreshAccount(), leads.refresh(), listings.refresh(), photos.refresh(), plan.refresh()]);
    } finally {
      setRefreshing(false);
    }
  }

  const firstName = business.contactName.split(" ")[0];
  const refreshError = leads.refreshError ?? listings.refreshError;
  const approved = business.status === "approved";
  const photoCount = photos.data ? (photos.data.cover ? 1 : 0) + photos.data.work.length : null;
  const checklist =
    listings.data && photoCount !== null ? <Checklist business={business} listings={listings.data.listings} photoCount={photoCount} /> : null;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh} gap={24} testID="dashboard">
      <Title size="2xl" subtitle={[service?.name, business.base].filter(Boolean).join(" · ")}>
        {business.name}
      </Title>

      {account.role === "admin" ? <AdminNote /> : null}

      {flash?.welcome ? (
        <Notice
          tone="peach"
          icon={PartyPopper}
          title={`Welcome to LekkerFix, ${firstName}!`}
          action={
            <Button size="sm" variant="secondary" icon={Tag} onPress={() => router.push(businessHref.services)} testID="welcome-services">
              Add your services
            </Button>
          }
        >
          Your business account is ready. Start by adding the services you offer and what you charge, so customers know what
          to expect.
        </Notice>
      ) : flash ? (
        <Notice tone={flash.tone} title={flash.title}>
          {flash.text}
        </Notice>
      ) : null}

      {refreshError && !refreshing ? <Notice tone="error">{refreshError}</Notice> : null}

      <StatusBanner business={business} plan={plan.data ?? null} />

      {approved ? <Requests business={business} leads={leads} /> : checklist}
      {approved ? checklist : <Requests business={business} leads={leads} />}

      <ManageLinks />
    </Screen>
  );
}

function TeamNote({ note }: { note: string }) {
  if (!note) return null;
  return (
    <View style={{ marginTop: 8, padding: 12, borderRadius: radii.input, backgroundColor: colors.white, gap: 2 }}>
      <Text weight="bold">A note from the LekkerFix team</Text>
      <Text selectable>{note}</Text>
    </View>
  );
}

// Where the business stands. Live is one short line with the way to the
// public page; waiting and paused say what happens next.
//
// The plan only ever shows as a status: the app doesn't sell plans or say
// where they're sold (Apple's and Google's payment rules), so a business
// whose plan isn't active is told what that means and how to reach us.
export function StatusBanner({ business, plan }: { business: OwnBusiness; plan: SubscriptionResponse | null }) {
  const { refresh } = useCatalogState();
  if (business.status === "approved" && plan && !plan.entitled) {
    return (
      <Notice
        tone="warning"
        icon={CreditCard}
        title="Your business isn't listed right now"
        testID="status-plan-inactive"
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={Mail}
            onPress={() => void Linking.openURL(`mailto:${site.supportEmail}`)}
            accessibilityLabel={`Email ${site.supportEmail}`}
            testID="email-support-plan"
          >
            {`Email ${site.supportEmail}`}
          </Button>
        }
      >
        <Text>
          Your LekkerFix plan isn't active, so customers can't find you and you can't accept new requests. You can still
          finish the jobs you've accepted. Your details, services and reviews are kept.
        </Text>
      </Notice>
    );
  }
  if (business.status === "approved") {
    return (
      <Notice
        tone="success"
        title="Your business is live on LekkerFix"
        testID="status-approved"
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={ArrowUpRight}
            iconPosition="end"
            onPress={() => {
              // The app's copy of the public catalog may not have caught up yet.
              void refresh();
              router.push(proHref(business.slug));
            }}
            testID="see-public-page"
          >
            See your public page
          </Button>
        }
      >
        {planLine(plan)}
      </Notice>
    );
  }
  if (business.status === "suspended") {
    return (
      <Notice
        tone="warning"
        icon={Ban}
        title="Your business is paused"
        testID="status-suspended"
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={Mail}
            onPress={() => void Linking.openURL(`mailto:${site.supportEmail}`)}
            accessibilityLabel={`Email ${site.supportEmail}`}
            testID="email-support"
          >
            {`Email ${site.supportEmail}`}
          </Button>
        }
      >
        <Text>It's hidden from LekkerFix for now and won't get new requests. Your details and services are kept.</Text>
        <TeamNote note={business.note} />
      </Notice>
    );
  }
  return (
    <Notice tone="info" icon={Hourglass} title="Waiting for approval" testID="status-pending">
      <Text>
        We're checking your details. Your business appears on LekkerFix once it's approved. Meanwhile, add your services and
        finish your page below.
      </Text>
      <TeamNote note={business.note} />
    </Notice>
  );
}

// "Your plan: Solo, Active". Read-only, with no price (store rules).
function planLine(plan: SubscriptionResponse | null) {
  const sub = plan?.subscription;
  if (!sub || sub.status === "cancelled") return undefined;
  const name = getPlan(sub.plan)?.name ?? "LekkerFix";
  return <Text testID="plan-status">{`Your plan: ${name}, ${subscriptionLabel(sub)}`}</Text>;
}

const links: { label: string; detail: string; href: string; icon: LucideIcon; testID: string }[] = [
  {
    label: "Schedule",
    detail: "Your confirmed appointments, day by day, with directions.",
    href: businessHref.schedule,
    icon: CalendarDays,
    testID: "link-schedule",
  },
  {
    label: "My services",
    detail: "Your price list. Add, change or hide services.",
    href: businessHref.services,
    icon: Tag,
    testID: "link-services",
  },
  {
    label: "Photos",
    detail: "Your logo, a cover photo and photos of your work.",
    href: businessHref.photos,
    icon: Images,
    testID: "link-photos",
  },
  {
    label: "Business profile",
    detail: "What customers see on your page, and how we reach you.",
    href: businessHref.profile,
    icon: Store,
    testID: "link-profile",
  },
  {
    label: "Account",
    detail: "Your login, password and Log out.",
    href: businessHref.account,
    icon: UserRound,
    testID: "link-account",
  },
];

// A peach square with an ember icon, like the service discs.
function IconDisc({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 44, height: 44, borderRadius: radii.input, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
    >
      <Icon size={24} color={colors.brand600} />
    </View>
  );
}

function ManageLinks() {
  return (
    <View style={{ gap: 12 }}>
      <Heading>Manage your business</Heading>
      {links.map(({ label, detail, href, icon, testID }) => (
        <Card key={href} onPress={() => router.push(href)} accessibilityLabel={`${label}. ${detail}`} testID={testID}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconDisc icon={icon} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size="lg" weight="bold">
                {label}
              </Text>
              <Text color="inkSoft">{detail}</Text>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

type Step = { label: string; detail: string; href: string; done: boolean; optional?: boolean };

// What's left to make the public page useful. Hidden once the essentials are done.
function Checklist({ business, listings, photoCount }: { business: OwnBusiness; listings: OwnListing[]; photoCount: number }) {
  const shown = listings.filter((l) => l.active).length;
  const steps: Step[] = [
    {
      label: "Add at least one service",
      detail: "With a fixed price, a starting price, an hourly rate or no set price. Customers choose by price.",
      href: businessHref.services,
      done: shown > 0,
    },
    {
      label: "Add photos of your work",
      detail: "A cover photo and a few jobs you're proud of. Businesses with photos get chosen more.",
      href: businessHref.photos,
      done: photoCount >= 2,
    },
    {
      label: "Describe your business",
      detail: "A few lines about what you do and how you work.",
      href: businessHref.profile,
      done: business.bio.trim().length > 0,
    },
    {
      label: "Add your experience and languages",
      detail: "Years in the trade and the languages you speak.",
      href: businessHref.profile,
      done: business.yearsExperience !== null && business.languages.length > 0,
    },
    {
      label: "Add your licence or insurance",
      detail: "If your trade has a licence or registration, or you have insurance.",
      href: businessHref.profile,
      done: Boolean(business.licence || business.insuredFor),
      optional: true,
    },
  ];
  const required = steps.filter((s) => !s.optional);
  const done = required.filter((s) => s.done).length;
  if (done === required.length) return null;

  return (
    <View style={{ gap: 12 }} testID="checklist">
      <Heading>Get your page ready</Heading>
      <Text color="inkSoft">Customers choose businesses that tell them more. Tap a step to do it.</Text>
      <View style={{ gap: 6 }}>
        <Text weight="bold">
          {done} of {required.length} done
        </Text>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Setup progress"
          accessibilityValue={{ min: 0, max: required.length, now: done }}
          style={{ height: 10, borderRadius: radii.badge, backgroundColor: colors.sand, overflow: "hidden" }}
        >
          <View style={{ height: "100%", width: `${(done / required.length) * 100}%`, backgroundColor: colors.brand600 }} />
        </View>
      </View>
      {steps.map((step) => (
        <Card
          key={step.label}
          onPress={() => router.push(step.href)}
          accessibilityLabel={`${step.label}${step.done ? ", done" : ""}`}
          accessibilityHint={step.detail}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <View style={{ paddingTop: 1 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {step.done ? <CircleCheck size={24} color={colors.success} /> : <Circle size={24} color={colors.lineStrong} strokeWidth={2.25} />}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text size="lg" weight="bold">
                {step.label}
                {step.optional ? (
                  <Text size="lg" color="inkSoft">
                    {" "}(if it applies)
                  </Text>
                ) : null}
              </Text>
              {step.done ? <Badge tone="success">Done</Badge> : <Text color="inkSoft">{step.detail}</Text>}
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

// A short line saying what a tab holds, above its list.
function TabIntro({ children }: { children: string }) {
  return <Text color="inkSoft">{children}</Text>;
}

function Requests({
  business,
  leads,
}: {
  business: OwnBusiness;
  leads: { data: LeadsResponse | null; error: unknown; loading: boolean; retry: () => Promise<void> };
}) {
  const catalog = useCatalog();
  const services = useMemo(() => new Map(catalog.services.map((s) => [s.slug, s])), [catalog.services]);
  const [tab, setTab] = useState("new");
  const area = `within ${business.radiusKm} km of ${business.base || "your base"}`;

  if (business.status !== "approved") {
    const paused = business.status === "suspended";
    return (
      <View style={{ gap: 12 }}>
        <Heading>Requests</Heading>
        <EmptyState
          icon={paused ? Ban : Inbox}
          title={paused ? "No requests while you're paused" : "Requests appear here once you're approved"}
          message={
            paused
              ? "You won't get new requests while your business is paused."
              : `Once your business is approved, requests from customers ${area} show up here and you can accept them.`
          }
          action={
            paused ? undefined : (
              <Button variant="secondary" icon={Tag} onPress={() => router.push(businessHref.services)} testID="services-meanwhile">
                Set up your services meanwhile
              </Button>
            )
          }
        />
      </View>
    );
  }

  const header = (
    <View style={{ gap: 4 }}>
      <Heading>Requests</Heading>
      <Text color="inkSoft">Customers who chose you. Open a request to accept it with an estimated day, or say you can't take it.</Text>
    </View>
  );

  if (leads.loading) {
    return (
      <View style={{ gap: 12 }}>
        {header}
        <LoadingView label="Loading requests…" style={{ minHeight: 160 }} />
      </View>
    );
  }
  if (!leads.data) {
    return (
      <View style={{ gap: 12 }}>
        {header}
        <ErrorView error={leads.error} onRetry={leads.retry} style={{ minHeight: 200 }} />
      </View>
    );
  }

  const { open, booked, closed } = leads.data;
  // Accepted: the business will do it, but the exact time isn't agreed
  // yet. Appointments: the time is agreed (and completed jobs after them).
  const accepted = booked.filter((l) => l.status === "booked" && !l.appointment);
  const toDo = booked.filter((l) => l.status === "booked" && l.appointment);
  const done = booked.filter((l) => l.status === "done");

  return (
    <View style={{ gap: 16 }} testID="requests">
      {header}
      <LeadTabs
        active={tab}
        onChange={setTab}
        tabs={[
          {
            id: "new",
            label: "New",
            count: open.length,
            content: open.length ? (
              <View style={{ gap: 12 }}>
                <TabIntro>Customers who chose you and are waiting for your answer. Accept with an estimated day, or let them know you can&apos;t.</TabIntro>
                <LeadList leads={open} services={services} />
              </View>
            ) : (
              <EmptyState
                icon={Inbox}
                title="No new requests right now"
                message={`Requests for the services you offer, ${area}, show up here. Adding more services brings in more requests.`}
                action={
                  <Button variant="secondary" icon={Tag} onPress={() => router.push(businessHref.services)} testID="new-empty-services">
                    My services
                  </Button>
                }
                testID="new-empty"
              />
            ),
          },
          {
            id: "accepted",
            label: "Accepted",
            count: accepted.length,
            content: accepted.length ? (
              <View style={{ gap: 12 }}>
                <TabIntro>Jobs you accepted with an estimate. Agree the exact time with the customer by message or phone, then set the appointment.</TabIntro>
                <LeadList leads={accepted} services={services} />
              </View>
            ) : (
              <EmptyState
                icon={Handshake}
                title="No accepted jobs waiting for a time"
                message="When you accept a request, it shows here until you set the appointment you agreed with the customer."
              />
            ),
          },
          {
            id: "booked",
            label: "Appointments",
            count: toDo.length,
            content: toDo.length || done.length ? (
              <View style={{ gap: 24 }}>
                {toDo.length ? (
                  <View style={{ gap: 12 }}>
                    <TabIntro>Jobs with an agreed time. Your Schedule shows them day by day.</TabIntro>
                    <LeadList leads={toDo} services={services} />
                  </View>
                ) : null}
                {done.length ? (
                  <View style={{ gap: 12 }}>
                    <Heading size="xl">Completed</Heading>
                    <LeadList leads={done} services={services} />
                  </View>
                ) : null}
              </View>
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title="No appointments yet"
                message="When you set the time you agreed with a customer, the job shows here."
              />
            ),
          },
          {
            id: "closed",
            label: "Closed",
            count: closed.length,
            content: closed.length ? (
              <View style={{ gap: 12 }}>
                <TabIntro>Requests and appointments that were cancelled.</TabIntro>
                <LeadList leads={closed} services={services} />
              </View>
            ) : (
              <EmptyState
                icon={Archive}
                title="Nothing closed yet"
                message="Requests and appointments that are cancelled show here."
              />
            ),
          },
        ]}
      />
    </View>
  );
}
