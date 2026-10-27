// Wraps the business screens that need someone logged in (and, for most,
// their business). While the account loads it shows a spinner; when the
// phone has been logged out, for example after the API answered 401, it
// asks them to log in again and comes back here afterwards. A customer
// account is told business screens aren't for it and sent to My requests.
import type { ReactNode } from "react";
import { router } from "expo-router";
import { ClipboardList, LogIn, Store } from "lucide-react-native";
import type { Account, OwnBusiness } from "@shared/types";
import { Button, EmptyState, ErrorView, LoadingView, Screen } from "@/components/ui";
import { isCustomer, useAuth } from "@/lib/auth";
import { loginAgainHref, showBusinessTab } from "./navigation";

function Centered({ children }: { children: ReactNode }) {
  return <Screen contentStyle={{ justifyContent: "center" }}>{children}</Screen>;
}

export function RequireAccount({ children }: { children: (account: Account) => ReactNode }) {
  const { session, account, loading, accountError, refreshAccount } = useAuth();
  if (loading) {
    return (
      <Screen scroll={false}>
        <LoadingView />
      </Screen>
    );
  }
  if (!session) {
    return (
      <Centered>
        <EmptyState
          icon={LogIn}
          title="Please log in again"
          message="You've been logged out. Log in to carry on where you were."
          action={
            <Button size="lg" onPress={() => router.push(loginAgainHref)} testID="log-in-again">
              Log in
            </Button>
          }
        />
      </Centered>
    );
  }
  if (!account) {
    return (
      <Screen scroll={false}>
        <ErrorView message={accountError ?? undefined} onRetry={refreshAccount} />
      </Screen>
    );
  }
  return <>{children(account)}</>;
}

export function RequireBusiness({ children }: { children: (business: OwnBusiness, account: Account) => ReactNode }) {
  return (
    <RequireAccount>
      {(account) =>
        account.business ? (
          children(account.business, account)
        ) : isCustomer(account) ? (
          <Centered>
            <EmptyState
              icon={ClipboardList}
              title="This is a customer account"
              message="Business screens are for businesses on LekkerFix. Your requests and messages are under My requests."
              action={
                <Button size="lg" onPress={() => router.dismissTo("/requests")} testID="customer-to-requests">
                  Go to my requests
                </Button>
              }
              testID="customer-account-note"
            />
          </Centered>
        ) : (
          <Centered>
            <EmptyState
              icon={Store}
              title="Set up your business first"
              message="Tell us the basics about your business, then you can add your services, prices and photos."
              action={
                <Button size="lg" onPress={showBusinessTab}>
                  Set up your business
                </Button>
              }
            />
          </Centered>
        )
      }
    </RequireAccount>
  );
}
