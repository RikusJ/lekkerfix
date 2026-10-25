// LekkerFix admins can log in to the app, but the admin area stays on the
// website.
import { useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink, LogOut, ShieldCheck, Store } from "lucide-react-native";
import type { Account } from "@shared/types";
import { Button, Card, Heading, Notice, Screen, Text, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { colors, radii } from "@/lib/theme";
import { signOutOnPurpose } from "./flash";

function openAdmin() {
  return WebBrowser.openBrowserAsync(siteUrl("/admin"), { toolbarColor: colors.white, controlsColor: colors.brand600 });
}

// The business tab for an admin account without a business of its own.
export function AdminHome({ account, onSetUpBusiness }: { account: Account; onSetUpBusiness: () => void }) {
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  return (
    <Screen gap={24} testID="admin-home">
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: 64, height: 64, borderRadius: radii.full, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
      >
        <ShieldCheck size={32} color={colors.brand700} />
      </View>
      <Title subtitle="Approving businesses, checks, service categories, requests and accounts are all on the LekkerFix website.">
        Admin tools are on the website
      </Title>

      <Card panel style={{ gap: 16 }}>
        <View style={{ gap: 2 }}>
          <Text color="inkSoft">You're logged in as a LekkerFix admin:</Text>
          <Text size="lg" weight="bold" selectable testID="admin-email">
            {account.email}
          </Text>
        </View>
        <Button size="lg" icon={ExternalLink} iconPosition="end" onPress={() => void openAdmin()} fullWidth testID="open-admin">
          Open the admin area
        </Button>
        <Button
          variant="secondary"
          icon={LogOut}
          loading={leaving}
          loadingText="Logging out…"
          onPress={async () => {
            setLeaving(true);
            try {
              await signOutOnPurpose(signOut, { tone: "info", text: "You're logged out." });
            } finally {
              setLeaving(false);
            }
          }}
          fullWidth
          testID="log-out"
        >
          Log out
        </Button>
      </Card>

      <View style={{ gap: 12 }}>
        <Heading size="xl">Run a business yourself too?</Heading>
        <Text color="inkSoft">You only need a business profile if you also offer services on LekkerFix.</Text>
        <Button variant="secondary" icon={Store} onPress={onSetUpBusiness} testID="admin-set-up">
          Set up a business
        </Button>
      </View>
    </Screen>
  );
}

// A line at the top of the dashboard for an admin who also has a business.
export function AdminNote() {
  return (
    <Notice
      icon={ShieldCheck}
      action={
        <Button size="sm" variant="secondary" icon={ExternalLink} iconPosition="end" onPress={() => void openAdmin()} testID="admin-note-open">
          Open the admin area
        </Button>
      }
    >
      You're logged in as a LekkerFix admin. Admin tools are on the website.
    </Notice>
  );
}
