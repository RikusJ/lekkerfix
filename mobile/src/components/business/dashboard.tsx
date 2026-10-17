// The signed-in business's home: the website's /business overview and
// /business/requests on one screen. Status, what's left to set up, the
// requests in tabs, and links to services, profile and account.
import { useMemo, useState, type ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import {
  ArrowUpRight,
  Ban,
  ChevronRight,
  Circle,
  CircleCheck,
  Hourglass,
  Inbox,
  PartyPopper,
  Store,
  Tag,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import type { LeadsResponse } from "@shared/api/contract";
import { site } from "@shared/config";
import { getService } from "@shared/data";
import type { Account, OwnBusiness, OwnListing } from "@shared/types";
import { Button, Card, EmptyState, ErrorView, LoadingView, Notice, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, proHref } from "@/lib/routes";
import { colors, radii, touchTarget } from "@/lib/theme";
import { AdminNote } from "./admin";
import type { Flash } from "./flash";
import { CanvasNotice } from "./form-bits";
import { LeadList } from "./lead-card";
import { LeadTabs } from "./lead-tabs";
import { useOnForeground, useResource } from "./use-resource";

export function Dashboard({ account, business, flash }: { account: Account; business: OwnBusiness; flash: Flash | null }) {
  const { refreshAccount } = useAuth();
  const catalog = useCatalog();
  const leads = useResource(api.getLeads);
  const listings = useResource(api.getListings);
  const [refreshing, setRefreshing] = useState(false);
  const service = getService(catalog, business.service);
  // Back in front: pick up an approval (or a pause) as well as new requests.
  useOnForeground(() => void refreshAccount());

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([refreshAccount(), leads.refresh(), listings.refresh()]);
    } finally {
      setRefreshing(false);
    }
  }

  const firstName = business.contactName.split(" ")[0];
  const refreshError = leads.refreshError ?? listings.refreshError;

  return (
    <Screen background="canvas" refreshing={refreshing} onRefresh={refresh} gap={20} testID="dashboard">
      <View style={{ gap: 4 }}>
        <Text size="2xl" weight="semibold" tracking="tight" accessibilityRole="header">
          {business.name}
        </Text>
        <Text color="inkSoft">{[service?.name, business.base].filter(Boolean).join(" · ")}</Text>
      </View>

      {account.role === "admin" ? <AdminNote /> : null}

      {flash?.welcome ? (
        <Banner icon={PartyPopper} bg={colors.brand50} border={colors.brand100} iconColor={colors.brand600}>
          <Text weight="semibold">Welcome to LekkerFix, {firstName}!</Text>
          <Text color="inkSoft">
            Your business account is ready. Start by adding the services you offer and what you charge, so customers know
            what to expect.
          </Text>
        </Banner>
      ) : flash ? (
        <CanvasNotice tone={flash.tone} title={flash.title}>
          {flash.text}
        </CanvasNotice>
      ) : null}

      {refreshError && !refreshing ? <Notice tone="error">{refreshError}</Notice> : null}

      <StatusBanner business={business} />

      <QuickLinks />

      {/* Once approved, requests are what they come for; until then, getting ready. */}
      {business.status === "approved" ? <Requests business={business} leads={leads} /> : null}
      {listings.data ? <Checklist business={business} listings={listings.data.listings} /> : null}
      {business.status !== "approved" ? <Requests business={business} leads={leads} /> : null}
    </Screen>
  );
}

// A tinted box with an icon, like the website's rounded-3xl status panels.
function Banner({
  icon: Icon,
  bg,
  border,
  iconColor,
  children,
  testID,
}: {
  icon: LucideIcon;
  bg: string;
  border?: string;
  iconColor: string;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        padding: 20,
        borderRadius: radii["3xl"],
        backgroundColor: bg,
        borderWidth: border ? 1 : 0,
        borderColor: border,
      }}
    >
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={24} color={iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>{children}</View>
    </View>
  );
}

function TeamNote({ note }: { note: string }) {
  if (!note) return null;
  return (
    <View style={{ marginTop: 8, padding: 16, borderRadius: radii["2xl"], backgroundColor: "rgba(255, 255, 255, 0.7)", gap: 4 }}>
      <Text size="sm" weight="semibold">
        A note from the LekkerFix team
      </Text>
      <Text selectable>{note}</Text>
    </View>
  );
}

export function StatusBanner({ business }: { business: OwnBusiness }) {
  const { refresh } = useCatalogState();
  if (business.status === "approved") {
    return (
      <Banner icon={CircleCheck} bg={colors.emerald50} iconColor={colors.emerald900} testID="status-approved">
        <Text weight="semibold" style={{ color: colors.emerald900 }}>
          Your business is live on LekkerFix
        </Text>
        <Text style={{ color: colors.emerald900 }}>
          Customers can find you and book your services. New requests in your area show up under Requests below.
        </Text>
        <Button
          size="sm"
          variant="secondary"
          icon={ArrowUpRight}
          onPress={() => {
            // The app's copy of the public catalog may not have caught up yet.
            void refresh();
            router.push(proHref(business.slug));
          }}
          style={{ marginTop: 8 }}
        >
          See your public page
        </Button>
      </Banner>
    );
  }
  if (business.status === "suspended") {
    return (
      <Banner icon={Ban} bg={colors.red50} iconColor={colors.red900} testID="status-suspended">
        <Text weight="semibold" style={{ color: colors.red900 }}>
          Your business is paused
        </Text>
        <Text style={{ color: colors.red900 }}>
          It's hidden from LekkerFix for now and won't get new requests. Your details and services are kept.
        </Text>
        <TeamNote note={business.note} />
        <Text size="sm" style={{ color: colors.red900, marginTop: 8 }}>
          Questions? Email{" "}
          <Text
            size="sm"
            weight="semibold"
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`mailto:${site.supportEmail}`)}
            style={{ color: colors.red900, textDecorationLine: "underline" }}
          >
            {site.supportEmail}
          </Text>
          .
        </Text>
      </Banner>
    );
  }
  return (
    <Banner icon={Hourglass} bg={colors.amber50} iconColor={colors.amber900} testID="status-pending">
      <Text weight="semibold" style={{ color: colors.amber900 }}>
        Waiting for approval
      </Text>
      <Text style={{ color: colors.amber900 }}>
        We're checking your details. Your business appears on LekkerFix once approved; you can add services meanwhile.
      </Text>
      <TeamNote note={business.note} />
    </Banner>
  );
}

const links: { label: string; href: string; icon: LucideIcon; testID: string }[] = [
  { label: "My services", href: businessHref.services, icon: Tag, testID: "link-services" },
  { label: "Business profile", href: businessHref.profile, icon: Store, testID: "link-profile" },
  { label: "Account", href: businessHref.account, icon: UserRound, testID: "link-account" },
];

function QuickLinks() {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {links.map(({ label, href, icon: Icon, testID }) => (
        <Pressable
          key={href}
          onPress={() => router.push(href)}
          accessibilityRole="button"
          testID={testID}
          style={({ pressed }) => ({
            flexGrow: 1,
            flexBasis: 96,
            minHeight: touchTarget + 28,
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            padding: 12,
            borderRadius: radii["2xl"],
            borderWidth: 1,
            borderColor: pressed ? colors.brand500 : colors.line,
            backgroundColor: colors.white,
          })}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon size={22} color={colors.brand600} />
          </View>
          <Text size="sm" weight="semibold" align="center">
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

type Step = { label: string; detail: string; href: string; done: boolean; optional?: boolean };

// What's left to make the public page useful. Hidden once the essentials are done.
function Checklist({ business, listings }: { business: OwnBusiness; listings: OwnListing[] }) {
  const shown = listings.filter((l) => l.active).length;
  const steps: Step[] = [
    {
      label: "Describe your business",
      detail: "A few lines about what you do and how you work.",
      href: businessHref.profile,
      done: business.bio.trim().length > 0,
    },
    {
      label: "Add at least one service",
      detail: "With a fixed price, starting price, hourly rate or quote only.",
      href: businessHref.services,
      done: shown > 0,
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
    <Card testID="checklist">
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Get your page ready
        </Text>
        <Text size="sm" color="inkSoft">
          {done} of {required.length} done
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Setup progress"
        accessibilityValue={{ min: 0, max: required.length, now: done }}
        style={{ marginTop: 12, height: 8, borderRadius: radii.full, backgroundColor: colors.canvas, overflow: "hidden" }}
      >
        <View style={{ height: "100%", width: `${(done / required.length) * 100}%`, borderRadius: radii.full, backgroundColor: colors.brand500 }} />
      </View>
      <View style={{ marginTop: 8 }}>
        {steps.map((step, i) => (
          <Pressable
            key={step.label}
            onPress={() => router.push(step.href)}
            accessibilityRole="button"
            accessibilityLabel={`${step.label}${step.done ? ", done" : ""}`}
            accessibilityHint={step.detail}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 12,
              paddingVertical: 12,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.line,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <View style={{ paddingTop: 2 }}>
              {step.done ? <CircleCheck size={20} color={colors.emerald600} /> : <Circle size={20} color="rgba(75, 85, 101, 0.4)" />}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text weight="medium" color={step.done ? "inkSoft" : "ink"}>
                {step.label}
                {step.optional ? (
                  <Text weight="normal" color="inkSoft">
                    {" "}(if it applies)
                  </Text>
                ) : null}
              </Text>
              <Text size="sm" color="inkSoft">
                {step.detail}
              </Text>
            </View>
            <View style={{ paddingTop: 2 }}>
              <ChevronRight size={20} color={colors.inkSoft} />
            </View>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <View style={{ padding: 20, borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 12 }}>
      {typeof children === "string" ? <Text color="inkSoft">{children}</Text> : children}
    </View>
  );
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
      <EmptyState
        icon={paused ? Ban : Inbox}
        title={paused ? "Your business is paused" : "Requests appear here once you're approved"}
        message={
          paused
            ? "You won't get new requests while your business is paused."
            : `Once your business is approved, requests from customers ${area} show up here and you can send them quotes.`
        }
        action={
          paused ? undefined : (
            <Button onPress={() => router.push(businessHref.services)} testID="services-meanwhile">
              Set up your services meanwhile
            </Button>
          )
        }
      />
    );
  }

  const header = (
    <View style={{ gap: 4 }}>
      <Text size="lg" weight="semibold" accessibilityRole="header">
        Requests
      </Text>
      <Text size="sm" color="inkSoft">
        Jobs from customers {area}.
      </Text>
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

  const { open, quoted, booked, closed } = leads.data;
  const toDo = booked.filter((l) => l.status !== "done");
  const done = booked.filter((l) => l.status === "done");

  return (
    <View style={{ gap: 12 }} testID="requests">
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
              <LeadList leads={open} services={services} />
            ) : (
              <Empty>
                <Text color="inkSoft">
                  No new requests right now. Requests for the services you offer, {area}, show up here. Adding more services
                  brings in more requests.
                </Text>
                <Button size="sm" variant="secondary" onPress={() => router.push(businessHref.services)}>
                  My services
                </Button>
              </Empty>
            ),
          },
          {
            id: "quoted",
            label: "Quoted",
            count: quoted.length,
            content: quoted.length ? (
              <LeadList leads={quoted} services={services} />
            ) : (
              <Empty>No quotes waiting for an answer. Quotes you send show here until the customer decides.</Empty>
            ),
          },
          {
            id: "booked",
            label: "Booked",
            count: toDo.length,
            content: booked.length ? (
              <View style={{ gap: 24 }}>
                {toDo.length ? <LeadList leads={toDo} services={services} /> : null}
                {done.length ? (
                  <View style={{ gap: 12 }}>
                    <Text size="sm" weight="semibold" color="inkSoft" accessibilityRole="header">
                      Done
                    </Text>
                    <LeadList leads={done} services={services} />
                  </View>
                ) : null}
              </View>
            ) : (
              <Empty>No bookings yet. When a customer accepts your quote, their contact details show here.</Empty>
            ),
          },
          {
            id: "closed",
            label: "Closed",
            count: closed.length,
            content: closed.length ? (
              <View style={{ gap: 12 }}>
                <Text size="sm" color="inkSoft">
                  Requests you quoted on that were cancelled, went to someone else, or that you withdrew from.
                </Text>
                <LeadList leads={closed} services={services} />
              </View>
            ) : (
              <Empty>Nothing here yet.</Empty>
            ),
          },
        ]}
      />
    </View>
  );
}
