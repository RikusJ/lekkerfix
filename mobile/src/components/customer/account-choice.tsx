// The top of Home: who you are on LekkerFix. Signed out, the two ways to
// sign up (always stacked, the same rows as the Account tab and the
// website), "You don't need an account to ask for help." and Log in.
// Signed in, a slim bar that leads to your own place: My requests for a
// customer, My business for a business or the LekkerFix team.
//
//   <AccountChoice />
import { useEffect, type ReactElement } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { CircleCheck, CircleUserRound, ShieldCheck, type LucideIcon } from "lucide-react-native";
import type { Account } from "@shared/types";
import { Avatar, Button, Card, ChoiceRow, Heading, Text, useLargeText } from "@/components/ui";
import { isCustomer, useAuth } from "@/lib/auth";
import { syncAccountRequests, useAccountRequests } from "@/lib/my-requests";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { firstName } from "./parts";

// The customer sign-up screen (app/customer/signup.tsx).
export const customerSignupHref = "/customer/signup";

// About the height of the signed-out block and of the slim bar, kept while
// the saved session loads so the page doesn't jump (and the sign-up rows
// never flash at someone who is logged in).
const CHOICE_HEIGHT = 300;
const BAR_HEIGHT = 80;

export function AccountChoice() {
  const { session, account, loading, accountError, refreshAccount } = useAuth();

  if (loading) return <View style={{ minHeight: session ? BAR_HEIGHT : CHOICE_HEIGHT }} testID="account-loading" />;
  if (!session) return <SignUpChoice />;
  if (!account) {
    return (
      <Bar
        icon={CircleUserRound}
        title="You're logged in"
        detail={accountError ?? "We couldn't load your account."}
        action={
          <Button variant="secondary" onPress={() => void refreshAccount()} testID="home-account-retry">
            Try again
          </Button>
        }
      />
    );
  }
  if (isCustomer(account)) return <CustomerBar account={account} />;
  return <BusinessBar account={account} />;
}

function SignUpChoice() {
  const large = useLargeText();
  return (
    <View style={{ gap: 10 }} testID="account-choice">
      <Heading>New here? Sign up free</Heading>
      <ChoiceRow
        variant="customer"
        title="Sign up as a Customer"
        detail="I need help at home"
        onPress={() => router.push(customerSignupHref)}
        testID="choose-customer"
      />
      <ChoiceRow
        variant="business"
        title="Sign up as a Contractor or Business"
        detail="I offer a home service"
        onPress={() => router.push(businessHref.signup)}
        testID="choose-business"
      />
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, paddingTop: 2 }}>
        <View style={{ paddingTop: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <CircleCheck size={20} color={colors.success} />
        </View>
        <Text color="successInk" weight="medium" style={{ flex: 1 }}>
          You don&apos;t need an account to ask for help.
        </Text>
      </View>
      <View
        style={{
          flexDirection: large ? "column" : "row",
          alignItems: large ? "flex-start" : "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text color="inkSoft">Already have an account?</Text>
        <Button variant="secondary" onPress={() => router.push(businessHref.login)} testID="choose-login">
          Log in
        </Button>
      </View>
    </View>
  );
}

function CustomerBar({ account }: { account: Account }) {
  const requests = useAccountRequests();
  // The account's requests, for the line under the name (and saving this
  // phone's requests to the account, as My requests does).
  useEffect(() => {
    syncAccountRequests().catch(() => {});
  }, [account.id]);

  const toCompare = (requests ?? []).filter((r) => r.status === "open").reduce((n, r) => n + r.quotes, 0);
  const detail =
    toCompare > 0
      ? `${toCompare} ${toCompare === 1 ? "quote" : "quotes"} to compare`
      : "Your requests are saved in your account.";
  return (
    <Bar
      icon={CircleUserRound}
      title={`Hi ${firstName(account.name) || "there"}`}
      detail={detail}
      action={
        <Button variant="secondary" onPress={() => router.navigate("/requests")} testID="home-my-requests">
          My requests
        </Button>
      }
      testID="account-bar-customer"
    />
  );
}

function BusinessBar({ account }: { account: Account }) {
  const business = account.business;
  const admin = account.role === "admin";
  const title = business ? business.name : admin ? "LekkerFix team" : "Finish setting up your business";
  const detail = business
    ? business.status === "approved"
      ? "Live on LekkerFix"
      : business.status === "pending"
        ? "Waiting for approval"
        : "Paused by LekkerFix"
    : admin
      ? "Logged in as a LekkerFix admin"
      : "Add your details to start getting requests.";
  return (
    <Bar
      icon={admin && !business ? ShieldCheck : CircleUserRound}
      avatar={business ? { name: business.name, color: business.color } : undefined}
      title={title}
      detail={detail}
      action={
        <Button variant="secondary" onPress={() => router.navigate(businessHref.home)} testID="home-my-business">
          Go to my business
        </Button>
      }
      testID="account-bar-business"
    />
  );
}

// The slim bar: a disc, two lines and one button. The button goes under
// the words when the text is large.
function Bar({
  icon: Icon,
  avatar,
  title,
  detail,
  action,
  testID,
}: {
  icon: LucideIcon;
  avatar?: { name: string; color: string };
  title: string;
  detail: string;
  action: ReactElement;
  testID?: string;
}) {
  const large = useLargeText();
  return (
    <Card style={{ paddingVertical: 12 }} testID={testID}>
      {/* The button goes under the name when they don't fit side by side. */}
      <View style={{ flexDirection: large ? "column" : "row", flexWrap: "wrap", alignItems: large ? "stretch" : "center", gap: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: large ? "auto" : 150, flexDirection: "row", alignItems: "center", gap: 12 }}>
          {avatar ? (
            <Avatar name={avatar.name} color={avatar.color} size={44} />
          ) : (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: 44, height: 44, borderRadius: radii.full, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
            >
              <Icon size={24} color={colors.brand700} />
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size="lg" weight="bold" accessibilityRole="header">
              {title}
            </Text>
            <Text color="inkSoft">{detail}</Text>
          </View>
        </View>
        {action}
      </View>
    </Card>
  );
}
