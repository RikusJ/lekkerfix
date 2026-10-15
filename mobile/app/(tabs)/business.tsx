// The business tab: "For pros" while no one is logged in (a short pitch
// with Log in and List your business), "My business" once they are: the
// dashboard, the set-up form for an account without a business, or a
// pointer to the website for admins.
import { useEffect, useRef, useState } from "react";
import { AdminHome } from "@/components/business/admin";
import { Dashboard } from "@/components/business/dashboard";
import { takeSignOutOnPurpose, useFlash } from "@/components/business/flash";
import { Pitch } from "@/components/business/pitch";
import { SetupBusiness } from "@/components/business/setup-business";
import { ErrorView, LoadingView, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function BusinessTab() {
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
      <Screen scroll={false} background="canvas">
        <LoadingView />
      </Screen>
    );
  }

  if (!session) {
    return <Pitch flash={expired ? { tone: "warning", text: "You've been logged out. Please log in again." } : flash} />;
  }

  if (!account) {
    return (
      <Screen scroll={false} background="canvas">
        <ErrorView message={accountError ?? undefined} onRetry={refreshAccount} />
      </Screen>
    );
  }

  if (account.business) return <Dashboard account={account} business={account.business} flash={flash} />;

  if (account.role === "admin" && !adminSetUp) {
    return <AdminHome account={account} onSetUpBusiness={() => setAdminSetUp(true)} />;
  }

  return <SetupBusiness account={account} onCancel={account.role === "admin" ? () => setAdminSetUp(false) : undefined} />;
}
