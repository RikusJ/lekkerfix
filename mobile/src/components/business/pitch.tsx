// The business tab when no one is logged in: a short version of the
// website's /for-pros page, with Log in and List your business.
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ArrowRight, BadgeCheck, FileText, Inbox, Link2, Phone, Tags, type LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { PrivacyLink } from "@/components/privacy-link";
import { Button, Card, Screen, Text } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import type { Flash } from "./flash";
import { CanvasNotice } from "./form-bits";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Inbox, title: "Requests near you", text: "See requests with photos and details from customers inside the distance you travel, for the services you offer." },
  { icon: Tags, title: "Your services, your prices", text: "List what you do with a fixed price, a starting price, an hourly rate or quote only." },
  { icon: FileText, title: "Quotes from your phone", text: "Send a fixed price, an estimate, a call-out fee or a rate per visit, with a note and when you can come." },
  { icon: Phone, title: "Customer details once booked", text: "When a customer accepts your quote you get their name, number, address and access notes." },
  { icon: Link2, title: "Your own profile page", text: "A page with your services, prices, areas and the checks we've confirmed, to share on WhatsApp or your van." },
];

const steps = [
  "Sign up with your business, main service and how far you travel",
  "Add your services and prices while we review your business",
  "We get in touch to confirm your checks, then approve you",
  "Start receiving requests and sending quotes",
];

export function Pitch({ flash }: { flash: Flash | null }) {
  return (
    <Screen background="canvas" gap={24} testID="pitch">
      {flash ? (
        <CanvasNotice tone={flash.tone} title={flash.title}>
          {flash.text}
        </CanvasNotice>
      ) : null}

      <View style={{ backgroundColor: colors.ink, borderRadius: radii["3xl"], padding: 24, gap: 16 }}>
        <Text size="sm" weight="semibold" style={{ color: colors.brand500, letterSpacing: 1, textTransform: "uppercase" }}>
          {site.name} for pros
        </Text>
        <Text size="3xl" weight="semibold" tracking="tight" accessibilityRole="header" style={{ color: colors.white }}>
          Spend your day on the work, not on admin.
        </Text>
        <Text style={{ color: "rgba(255, 255, 255, 0.7)" }}>
          List your services and prices, get requests from {site.city} homeowners near you, and send quotes from your phone.
          Free to join.
        </Text>
        <View style={{ gap: 12, marginTop: 8 }}>
          <Button variant="brand" icon={ArrowRight} onPress={() => router.push(businessHref.signup)} fullWidth testID="pitch-signup">
            List your business
          </Button>
          <Pressable
            onPress={() => router.push(businessHref.login)}
            accessibilityRole="button"
            testID="pitch-login"
            style={({ pressed }) => ({
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radii.full,
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.25)",
              backgroundColor: pressed ? "rgba(255, 255, 255, 0.08)" : colors.transparent,
            })}
          >
            <Text weight="semibold" style={{ color: colors.white }}>
              Log in
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text size="xl" weight="semibold" tracking="tight" accessibilityRole="header">
          Built for small businesses
        </Text>
        {features.map(({ icon: Icon, title, text }) => (
          <Card key={title} style={{ flexDirection: "row", gap: 14 }}>
            <View style={{ width: 44, height: 44, borderRadius: radii.xl, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
              <Icon size={20} color={colors.brand600} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text weight="semibold">{title}</Text>
              <Text size="sm" color="inkSoft">
                {text}
              </Text>
            </View>
          </Card>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <BadgeCheck size={32} color={colors.emerald600} />
        <Text size="xl" weight="semibold" tracking="tight" accessibilityRole="header">
          Checks customers can see
        </Text>
        <Text color="inkSoft">
          Our team looks at every business before it goes live, and confirms your ID, plus your trade registration and
          insurance where your work needs them.
        </Text>
        {steps.map((step, i) => (
          <Card key={step} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ width: 32, height: 32, borderRadius: radii.full, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" }}>
              <Text size="sm" weight="semibold" style={{ color: colors.white }}>
                {i + 1}
              </Text>
            </View>
            <Text style={{ flex: 1 }}>{step}</Text>
          </Card>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <Button variant="brand" onPress={() => router.push(businessHref.signup)} fullWidth>
          Create your business account
        </Button>
        <Button variant="secondary" onPress={() => router.push(businessHref.login)} fullWidth>
          Log in
        </Button>
        <Text size="xs" color="inkSoft" align="center">
          How we handle your details: <PrivacyLink size="xs" />.
        </Text>
      </View>
    </Screen>
  );
}
