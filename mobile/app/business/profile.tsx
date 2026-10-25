// The business's details (the website's /business/profile): what LekkerFix
// sets (status, the public page's address, confirmed checks), the edit
// form with PATCH /business and Save pinned at the bottom, and the way to
// delete the account. Leaving with unsaved changes asks first.
import { useState } from "react";
import { Linking, Share, View } from "react-native";
import { Stack, router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import {
  BadgeCheck,
  Check,
  Circle,
  CircleCheck,
  Copy,
  ExternalLink,
  IdCard,
  Mail,
  Share2,
  ShieldCheck,
  Trash2,
  UserCheck,
  type LucideIcon,
} from "lucide-react-native";
import { site } from "@shared/config";
import type { BusinessChecks, OwnBusiness } from "@shared/types";
import {
  BusinessFields,
  businessChanged,
  businessFieldOrder,
  businessValues,
  checkBusiness,
  dropChangedErrors,
  toBusinessInput,
  type BusinessValues,
  type Errors,
} from "@/components/business/business-fields";
import { problemsText, useFormFocus, useLeaveGuard } from "@/components/business/form-bits";
import { RequireBusiness } from "@/components/business/require-business";
import { Badge, Button, Card, Heading, Notice, Screen, Text, type BadgeTone } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

const statusText: Record<OwnBusiness["status"], { label: string; tone: BadgeTone }> = {
  pending: { label: "Waiting for approval", tone: "waiting" },
  approved: { label: "Live on LekkerFix", tone: "check" },
  suspended: { label: "Paused", tone: "danger" },
};

const checkList: { key: keyof BusinessChecks; label: string; icon: LucideIcon }[] = [
  { key: "id", label: "ID verified", icon: IdCard },
  { key: "background", label: "Background checked", icon: UserCheck },
  { key: "licence", label: "Licence checked", icon: BadgeCheck },
  { key: "insurance", label: "Insurance checked", icon: ShieldCheck },
];

export default function ProfileScreen() {
  return <RequireBusiness>{(business) => <Profile business={business} />}</RequireBusiness>;
}

function Profile({ business }: { business: OwnBusiness }) {
  const { refreshAccount } = useAuth();
  const catalog = useCatalog();
  const { refresh: refreshCatalog } = useCatalogState();
  const [saved, setSavedValues] = useState(() => businessValues(business));
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const focus = useFormFocus();
  useLeaveGuard(businessChanged(values, saved) && !saving);

  function change(next: BusinessValues) {
    setErrors((e) => dropChangedErrors(e, values, next));
    setValues(next);
    setDone(null);
  }

  async function save() {
    setDone(null);
    const found = checkBusiness(values, catalog.services);
    setErrors(found);
    if (focus.first(found, businessFieldOrder)) {
      setError(problemsText(found));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { business: next } = await api.updateBusiness(toBusinessInput(values));
      const now = businessValues(next);
      setSavedValues(now);
      setValues(now);
      setDone("Your changes are saved.");
      focus.show("message");
      void refreshCatalog();
      void refreshAccount();
    } catch (e) {
      const fields = fieldErrors(e);
      setError(errorMessage(e));
      setErrors(fields);
      if (!focus.first(fields, businessFieldOrder)) focus.show("message");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      gap={24}
      scrollRef={focus.scrollRef}
      testID="profile"
      footer={
        <Button size="lg" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="save-profile">
          Save changes
        </Button>
      }
    >
      <Stack.Screen options={{ title: "Business profile" }} />
      <Text color="inkSoft">What customers see on your page, and how we reach you. Change anything, then press Save changes.</Text>

      <SetByLekkerFix business={business} />

      <Card panel>
        <BusinessFields values={values} onChange={change} errors={errors} services={catalog.services} focus={focus} />
      </Card>

      <View ref={focus.at("message")} style={{ gap: 12 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {done ? <Notice tone="success">{done}</Notice> : null}
      </View>

      <View style={{ gap: 8 }}>
        <Heading size="xl">Delete my account</Heading>
        <Text color="inkSoft">Removes your login, this business, its services and your quotes. It can't be undone.</Text>
        <Button variant="secondary" icon={Trash2} onPress={() => router.push(businessHref.account)} testID="to-delete">
          Delete my account
        </Button>
      </View>
    </Screen>
  );
}

function SetByLekkerFix({ business }: { business: OwnBusiness }) {
  const status = statusText[business.status];
  const path = `/pros/${business.slug}`;
  const url = siteUrl(path);
  const live = business.status === "approved";
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      await Share.share({ message: `${business.name} on ${site.name}: ${url}` });
    } catch {
      await copy();
    }
  }

  async function copy() {
    await Clipboard.setStringAsync(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <Card panel style={{ gap: 20 }} testID="set-by-lekkerfix">
      <View style={{ gap: 4 }}>
        <Heading size="xl">Set by LekkerFix</Heading>
        <Text color="inkSoft">Our team manages these. Email us if something needs changing.</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text weight="bold">Status</Text>
        <Badge tone={status.tone}>{status.label}</Badge>
      </View>

      <View style={{ gap: 8 }}>
        <Text weight="bold">Your public page</Text>
        <Text color={live ? "brand700" : "inkSoft"} selectable testID="public-url">
          {live ? url : path}
        </Text>
        {live ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button size="sm" variant="secondary" icon={Share2} onPress={share} testID="share-page">
              Share
            </Button>
            <Button size="sm" variant="secondary" icon={copied ? Check : Copy} onPress={copy} testID="copy-page">
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={ExternalLink}
              onPress={() => void WebBrowser.openBrowserAsync(url, { toolbarColor: colors.white, controlsColor: colors.brand600 })}
              accessibilityLabel="Open your public page"
              testID="open-page"
            >
              Open
            </Button>
          </View>
        ) : (
          <Text color="inkSoft">Your page goes live here once your business is approved.</Text>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <Text weight="bold">Checks confirmed</Text>
        {checkList.map(({ key, label, icon: Icon }) => {
          const ok = business.checks[key];
          return (
            <View
              key={key}
              accessible
              accessibilityLabel={`${label}: ${ok ? "confirmed" : "not confirmed yet"}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              {ok ? <CircleCheck size={22} color={colors.success} /> : <Circle size={22} color={colors.lineStrong} strokeWidth={2.25} />}
              <Icon size={20} color={ok ? colors.successInk : colors.inkSoft} />
              <Text style={{ flex: 1, color: ok ? colors.successInk : colors.inkSoft }}>
                {label}
                <Text weight="bold" style={{ color: ok ? colors.successInk : colors.inkSoft }}>
                  {ok ? ": confirmed" : ": not yet"}
                </Text>
              </Text>
            </View>
          );
        })}
        <Text color="inkSoft">Confirmed checks show as badges on your public page.</Text>
      </View>

      <Button
        variant="secondary"
        icon={Mail}
        onPress={() =>
          void Linking.openURL(`mailto:${site.supportEmail}?subject=${encodeURIComponent(`Business details: ${business.name}`)}`)
        }
        testID="email-team"
      >
        {`Email ${site.supportEmail}`}
      </Button>
    </Card>
  );
}
