// The business's details (the website's /business/profile): what LekkerFix
// sets (status, the public page's address, confirmed checks), the edit
// form with PATCH /business, and the way to delete the account.
import { useState } from "react";
import { Linking, Share, View } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import {
  BadgeCheck,
  Circle,
  CircleCheck,
  Copy,
  ExternalLink,
  IdCard,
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
  businessValues,
  checkBusiness,
  dropChangedErrors,
  toBusinessInput,
  type BusinessValues,
  type Errors,
} from "@/components/business/business-fields";
import { TextLink } from "@/components/business/form-bits";
import { RequireBusiness } from "@/components/business/require-business";
import { Badge, Button, Card, Notice, Screen, Text, type BadgeTone } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

const statusText: Record<OwnBusiness["status"], { label: string; tone: BadgeTone }> = {
  pending: { label: "Waiting for approval", tone: "warning" },
  approved: { label: "Live on LekkerFix", tone: "success" },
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
  const [values, setValues] = useState(() => businessValues(business));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function change(next: BusinessValues) {
    setErrors((e) => dropChangedErrors(e, values, next));
    setValues(next);
    setSaved(null);
  }

  async function save() {
    setSaved(null);
    const found = checkBusiness(values, catalog.services);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { business: next } = await api.updateBusiness(toBusinessInput(values));
      setValues(businessValues(next));
      setSaved("Your changes are saved.");
      void refreshCatalog();
      void refreshAccount();
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen background="canvas" gap={20} testID="profile">
      <Text color="inkSoft">What customers see on your page, and how we reach you.</Text>

      <SetByLekkerFix business={business} />

      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 32 }}>
        <BusinessFields values={values} onChange={change} errors={errors} services={catalog.services} />
        <View style={{ gap: 12 }}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {saved ? <Notice tone="success">{saved}</Notice> : null}
          <Button variant="brand" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="save-profile">
            Save changes
          </Button>
        </View>
      </Card>

      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 8 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Delete my account
        </Text>
        <Text size="sm" color="inkSoft">
          Removes your login, this business, its services and your quotes. It can't be undone.
        </Text>
        <Button
          size="sm"
          variant="secondary"
          icon={Trash2}
          onPress={() => router.push(businessHref.account)}
          style={{ marginTop: 8, borderColor: colors.red200 }}
          testID="to-delete"
        >
          Delete my account
        </Button>
      </Card>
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
    <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 16 }} testID="set-by-lekkerfix">
      <View style={{ gap: 4 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Set by LekkerFix
        </Text>
        <Text size="sm" color="inkSoft">
          Our team manages these. Email us if something needs changing.
        </Text>
      </View>

      <View style={{ gap: 6 }}>
        <Text size="sm" weight="semibold">
          Status
        </Text>
        <Badge tone={status.tone}>{status.label}</Badge>
      </View>

      <View style={{ gap: 6 }}>
        <Text size="sm" weight="semibold">
          Your public page
        </Text>
        <Text size="sm" color={live ? "brand700" : "inkSoft"} selectable testID="public-url">
          {live ? url : path}
        </Text>
        {live ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
            <Button size="sm" variant="secondary" icon={Share2} onPress={share} testID="share-page">
              Share
            </Button>
            <Button size="sm" variant="secondary" icon={Copy} onPress={copy} testID="copy-page">
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={ExternalLink}
              onPress={() => void WebBrowser.openBrowserAsync(url, { toolbarColor: colors.white, controlsColor: colors.brand600 })}
              testID="open-page"
            >
              Open
            </Button>
          </View>
        ) : (
          <Text size="sm" color="inkSoft">
            Your page goes live here once your business is approved.
          </Text>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Text size="sm" weight="semibold">
          Checks confirmed
        </Text>
        {checkList.map(({ key, label, icon: Icon }) => {
          const ok = business.checks[key];
          const tint = ok ? colors.emerald800 : colors.inkSoft;
          return (
            <View
              key={key}
              accessible
              accessibilityLabel={`${label}: ${ok ? "confirmed" : "not confirmed yet"}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              {ok ? <CircleCheck size={16} color={tint} /> : <Circle size={16} color={tint} />}
              <Icon size={16} color={tint} />
              <Text size="sm" style={{ color: tint }}>
                {label}
              </Text>
            </View>
          );
        })}
        <Text size="sm" color="inkSoft">
          Confirmed checks show as badges on your public page.
        </Text>
      </View>

      <TextLink
        onPress={() =>
          void Linking.openURL(`mailto:${site.supportEmail}?subject=${encodeURIComponent(`Business details: ${business.name}`)}`)
        }
      >
        {`Email ${site.supportEmail}`}
      </TextLink>
    </Card>
  );
}
