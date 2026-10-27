// The 4th tab. "Account" while no one is logged in: the two ways to sign
// up, Log in, and a card to how LekkerFix works for businesses. A customer
// sees their account settings there. "My business" for business and admin
// accounts: the dashboard, the set-up form for an account without a
// business, or a pointer to the website for admins.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { BriefcaseBusiness } from "lucide-react-native";
import { AccountSettings } from "@/components/account-settings";
import { AdminHome } from "@/components/business/admin";
import { Dashboard } from "@/components/business/dashboard";
import { takeSignOutOnPurpose, useFlash, type Flash } from "@/components/business/flash";
import { SetupBusiness } from "@/components/business/setup-business";
import { Button, Card, ChoiceRow, ErrorView, LoadingView, Notice, Screen, Text, Title } from "@/components/ui";
import { isCustomer, useAuth } from "@/lib/auth";
import { businessHref, customerHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

export default function AccountTab() {
  const { session, account, loading, accountError, refreshAccount } = useAuth();
  const [flash, clearFlash] = useFlash("home");
  const [expired, setExpired] = useState(false);
  const [adminSetUp, setAdminSetUp] = useState(false);
  const signedIn = useRef(false);

  // A sign-out nobody asked for (the API said the session is no longer
  // valid, or it couldn't be refreshed) asks them to log in again.
  useEffect(() => {
    if (session && !signedIn.current) {
      signedIn.current = true;
      setExpired(false);
      clearFlash();
    } else if (!session && signedIn.current) {
      signedIn.current = false;
      setAdminSetUp(false);
      if (!takeSignOutOnPurpose()) setExpired(true);
    }
    // Runs when the session changes; clearFlash only resets state.
  }, [session]);

  if (loading) {
    return (
      <Screen scroll={false}>
        <LoadingView />
      </Screen>
    );
  }

  if (!session) {
    return <AccountHub flash={expired ? { tone: "warning", title: "You've been logged out", text: "Please log in again." } : flash} />;
  }

  if (!account) {
    return (
      <Screen scroll={false}>
        <ErrorView message={accountError ?? undefined} onRetry={refreshAccount} />
      </Screen>
    );
  }

  if (isCustomer(account)) return <AccountSettings account={account} />;

  if (account.business) return <Dashboard account={account} business={account.business} flash={flash} />;

  if (account.role === "admin" && !adminSetUp) {
    return <AdminHome account={account} onSetUpBusiness={() => setAdminSetUp(true)} />;
  }

  return <SetupBusiness account={account} onCancel={account.role === "admin" ? () => setAdminSetUp(false) : undefined} />;
}

// Signed out: the sign-up choice (larger than on Home), Log in, and the
// way to the business pitch.
function AccountHub({ flash }: { flash: Flash | null }) {
  const logIn = () => router.push(businessHref.login);
  return (
    <Screen gap={24} testID="account-hub">
      {flash ? (
        <Notice
          tone={flash.tone}
          title={flash.title}
          testID="account-flash"
          action={
            flash.tone === "warning" ? (
              <Button size="sm" variant="secondary" onPress={logIn} testID="flash-log-in">
                Log in
              </Button>
            ) : undefined
          }
        >
          {flash.text}
        </Notice>
      ) : null}

      <Title subtitle="Free for everyone. Customers keep their requests and messages in one place, on any device.">
        Sign up or log in
      </Title>

      <View style={{ gap: 12 }}>
        <ChoiceRow
          variant="customer"
          size="lg"
          title="Sign up as a Customer"
          detail="I need help at home"
          onPress={() => router.push(customerHref.signup())}
          testID="choose-customer"
        />
        <ChoiceRow
          variant="business"
          size="lg"
          title="Sign up as a Contractor or Business"
          detail="I offer a home service"
          onPress={() => router.push(businessHref.signup)}
          testID="choose-business"
        />
      </View>

      <View style={{ gap: 10 }}>
        <Text color="inkSoft">Already have an account?</Text>
        <Button variant="secondary" size="lg" fullWidth onPress={logIn} testID="choose-login">
          Log in
        </Button>
      </View>

      <Card
        onPress={() => router.push(businessHref.howItWorks)}
        accessibilityLabel="Run a home service business? See how LekkerFix works for businesses"
        testID="for-businesses"
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: colors.cocoa, alignItems: "center", justifyContent: "center" }}
          >
            <BriefcaseBusiness size={26} color={colors.apricot} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text size="lg" weight="bold">
              Run a home service business?
            </Text>
            <Text color="brand700" weight="bold">
              See how LekkerFix works for businesses
            </Text>
          </View>
        </View>
      </Card>

      <Notice tone="leaf">You don't need an account to ask for help.</Notice>
    </Screen>
  );
}
