// The login itself: its email, Log out, changing the password (on the
// website, which emails a link) and deleting the account, which Google Play
// requires apps with accounts to offer. Mirrors the website's
// /account/delete.
import { useState } from "react";
import { Linking, View } from "react-native";
import { ExternalLink, LogOut, Trash2 } from "lucide-react-native";
import { site } from "@shared/config";
import type { Account } from "@shared/types";
import { signOutOnPurpose } from "@/components/business/flash";
import { showBusinessTab } from "@/components/business/navigation";
import { RequireAccount } from "@/components/business/require-business";
import { openPrivacyPolicy } from "@/components/privacy-link";
import { Button, Card, Notice, Screen, Text, TextField } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalogState } from "@/lib/catalog";
import { colors, radii } from "@/lib/theme";

const removed = [
  "your login, so you can no longer log in with this email",
  "your business profile and its page on LekkerFix",
  "your services and prices",
  "the quotes you've sent, including ones customers accepted",
];

export default function AccountScreen() {
  return <RequireAccount>{(account) => <AccountDetails account={account} />}</RequireAccount>;
}

function AccountDetails({ account }: { account: Account }) {
  const { signOut, openPasswordReset } = useAuth();
  const { refresh: refreshCatalog } = useCatalogState();
  const [leaving, setLeaving] = useState(false);

  async function logOut() {
    setLeaving(true);
    try {
      await signOutOnPurpose(signOut, { tone: "info", text: "You're logged out." });
      showBusinessTab();
      // Home and Find show the business as customers see it again.
      void refreshCatalog();
    } finally {
      setLeaving(false);
    }
  }

  return (
    <Screen background="canvas" gap={20} testID="account">
      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 4 }}>
        <Text size="sm" color="inkSoft">
          Logged in as
        </Text>
        <Text weight="semibold" selectable testID="account-email">
          {account.email}
        </Text>
        {account.business ? (
          <Text size="sm" color="inkSoft">
            {account.business.name}
          </Text>
        ) : null}
        <Button
          variant="secondary"
          icon={LogOut}
          onPress={logOut}
          loading={leaving}
          loadingText="Logging out…"
          style={{ marginTop: 12 }}
          testID="account-log-out"
        >
          Log out
        </Button>
      </Card>

      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 8 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Change password
        </Text>
        <Text size="sm" color="inkSoft">
          We'll open the LekkerFix website, where you ask for a link by email. The link opens the website to choose a new password;
          then log in here with it.
        </Text>
        <Button
          size="sm"
          variant="secondary"
          icon={ExternalLink}
          onPress={() => void openPasswordReset()}
          style={{ marginTop: 4 }}
          testID="change-password"
        >
          Change password
        </Button>
      </Card>

      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 8 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Privacy
        </Text>
        <Text size="sm" color="inkSoft">
          What LekkerFix keeps about you and your customers, who sees it, and how to have it deleted.
        </Text>
        <Button
          size="sm"
          variant="secondary"
          icon={ExternalLink}
          onPress={() => void openPrivacyPolicy()}
          style={{ marginTop: 4 }}
          testID="privacy-policy"
        >
          Privacy policy
        </Button>
      </Card>

      <DeleteAccount account={account} />
    </Screen>
  );
}

function DeleteAccount({ account }: { account: Account }) {
  const { deleteAccount } = useAuth();
  const { refresh: refreshCatalog } = useCatalogState();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    if (typed.trim() !== "DELETE") {
      setError("Type DELETE in capital letters to confirm.");
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await signOutOnPurpose(deleteAccount, {
        tone: "success",
        text: "Your account is deleted. Thanks for being part of LekkerFix.",
      });
      showBusinessTab();
      // The business is gone from Home and Find.
      void refreshCatalog();
    } catch (e) {
      // Nothing was deleted, so they're still logged in.
      setError(errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 12, borderColor: colors.red200 }} testID="delete-account">
      <Text size="lg" weight="semibold" accessibilityRole="header">
        Delete my account
      </Text>
      <View style={{ gap: 6 }}>
        <Text size="sm" weight="semibold">
          Deleting your account removes for good:
        </Text>
        {removed.map((line) => (
          <View key={line} style={{ flexDirection: "row", gap: 8, paddingLeft: 4 }}>
            <Text size="sm" color="inkSoft">
              •
            </Text>
            <Text size="sm" color="inkSoft" style={{ flex: 1 }}>
              {line}
            </Text>
          </View>
        ))}
        <Text size="sm" color="inkSoft">
          Customers keep the requests they made. Asked for help as a customer? You don't have an account: email{" "}
          <Text
            size="sm"
            weight="semibold"
            color="brand700"
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`mailto:${site.supportEmail}`)}
          >
            {site.supportEmail}
          </Text>{" "}
          with your request's link and we'll delete it.
        </Text>
      </View>
      <Text size="sm" color="inkSoft">
        For <Text size="sm" weight="semibold">{account.email}</Text>
        {account.business ? (
          <>
            {" "}
            and <Text size="sm" weight="semibold">{account.business.name}</Text>
          </>
        ) : null}
      </Text>
      <TextField
        label="Type DELETE to confirm"
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        testID="delete-confirm"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button variant="danger" icon={Trash2} onPress={remove} loading={deleting} loadingText="Deleting…" fullWidth testID="delete-submit">
        Delete my account
      </Button>
    </Card>
  );
}
