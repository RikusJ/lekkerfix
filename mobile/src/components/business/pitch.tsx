// How LekkerFix works for businesses: a short version of the website's
// /for-pros page, with "Sign up as a Contractor or Business" and Log in.
// Opened from the signed-out Account tab (app/business/how-it-works.tsx).
import type { ReactNode } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ArrowRight, BadgeCheck, Images, Inbox, Link2, Phone, Tags, type LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { openPrivacyPolicy } from "@/components/privacy-link";
import { Button, Card, Heading, Notice, Screen, Text } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import type { Flash } from "./flash";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Inbox, title: "Customers choose you", text: "Customers nearby compare businesses by price, photos and reviews. When they choose you, their request comes straight to you." },
  { icon: Tags, title: "Your services, your prices", text: "List what you do with a fixed price, a starting price, an hourly rate or no set price. Clear prices help customers choose you." },
  { icon: Images, title: "Photos that sell your work", text: "Add your logo, a cover photo and up to 12 photos of jobs you're proud of. They show on every card customers compare." },
  { icon: Phone, title: "Talk to customers directly", text: "You get their name, number and address with the request. Accept with an estimated day, then agree the exact time by message or phone." },
  { icon: Link2, title: "Your own profile page", text: "A page with your services, prices, areas and the checks we've confirmed, to share on WhatsApp or your van." },
];

const steps = [
  "Sign up with your business, main service and how far you travel",
  "Add your services and prices while we review your business",
  "We get in touch to confirm your checks, then approve you",
  "Customers choose you, and you accept their requests with an estimated day",
];

const signUp = () => router.push(businessHref.signup);
const logIn = () => router.push(businessHref.login);

function Disc({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 44,
        height: 44,
        borderRadius: dark ? radii.full : radii.input,
        backgroundColor: dark ? colors.cocoa : colors.brand100,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </View>
  );
}

export function Pitch({ flash = null }: { flash?: Flash | null }) {
  return (
    <Screen gap={32} testID="pitch">
      {flash ? (
        <Notice tone={flash.tone} title={flash.title}>
          {flash.text}
        </Notice>
      ) : null}

      <View style={{ backgroundColor: colors.brand700, borderRadius: radii.panel, padding: 20, gap: 14 }}>
        <Text weight="bold" style={{ color: colors.onDark }}>
          {site.name} for businesses
        </Text>
        <Text size="3xl" weight="bold" tracking="tight" accessibilityRole="header" style={{ color: colors.white }}>
          Spend your day on the work, not on admin.
        </Text>
        <Text style={{ color: colors.onDark }}>
          List your services and prices, get requests from {site.city} homeowners near you, and talk to them directly from your phone. Free to
          join.
        </Text>
        <View style={{ gap: 12, marginTop: 6 }}>
          <Button variant="light" size="lg" icon={ArrowRight} iconPosition="end" onPress={signUp} fullWidth testID="pitch-signup">
            Sign up as a Contractor or Business
          </Button>
          <Button variant="outlineLight" onPress={logIn} fullWidth testID="pitch-login">
            Log in
          </Button>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Heading>Built for small businesses</Heading>
        {features.map(({ icon: Icon, title, text }) => (
          <Card key={title} style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
            <Disc>
              <Icon size={22} color={colors.brand600} />
            </Disc>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text size="lg" weight="bold">
                {title}
              </Text>
              <Text color="inkSoft">{text}</Text>
            </View>
          </Card>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <BadgeCheck size={30} color={colors.success} />
          </View>
          <Heading style={{ flex: 1 }}>Checks customers can see</Heading>
        </View>
        <Text color="inkSoft">
          Our team looks at every business before it goes live, and confirms your ID, plus your trade registration and insurance where
          your work needs them.
        </Text>
        <Card style={{ gap: 14 }}>
          <Text size="lg" weight="bold" accessibilityRole="header">
            How joining works
          </Text>
          {steps.map((step, i) => (
            <View key={step} style={{ flexDirection: "row", alignItems: "center", gap: 14 }} accessible accessibilityLabel={`Step ${i + 1}: ${step}`}>
              <Disc dark>
                <Text weight="bold" tabular style={{ color: colors.onDark }}>
                  {i + 1}
                </Text>
              </Disc>
              <Text style={{ flex: 1 }}>{step}</Text>
            </View>
          ))}
        </Card>
      </View>

      <View style={{ gap: 12 }}>
        <Button size="lg" onPress={signUp} fullWidth testID="pitch-signup-bottom">
          Sign up as a Contractor or Business
        </Button>
        <Button variant="secondary" onPress={logIn} fullWidth testID="pitch-login-bottom">
          Log in
        </Button>
        <Button variant="ghost" onPress={() => void openPrivacyPolicy()} testID="pitch-privacy">
          How we handle your details: Privacy policy
        </Button>
      </View>
    </Screen>
  );
}
