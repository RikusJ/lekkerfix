// LekkerFix admins can log in to the app, but the admin area stays on the
// website.
import { useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink, LogOut, ShieldCheck } from "lucide-react-native";
import type { Account } from "@shared/types";
import { Button, Card, Screen, Text, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { colors, radii } from "@/lib/theme";
import { signOutOnPurpose } from "./flash";
import { CanvasNotice } from "./form-bits";

function openAdmin() {
  return WebBrowser.openBrowserAsync(siteUrl("/admin"), { toolbarColor: colors.white, controlsColor: colors.brand600 });
}

// The business tab for an admin account without a business of its own.
export function AdminHome({ account, onSetUpBusiness }: { account: Account; onSetUpBusiness: () => void }) {
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  return (
    <Screen background="canvas" gap={20} testID="admin-home">
      <View style={{ width: 48, height: 48, borderRadius: radii["2xl"], backgroundColor: colors.white, alignItems: "center", justifyContent: "center" }}>
        <ShieldCheck size={24} color={colors.brand600} />
      </View>
      <Title subtitle="Approving businesses, checks, service categories, requests and accounts are all on the LekkerFix website.">
        Admin tools are on the website
      </Title>
      <Text size="sm" color="inkSoft">
        You're logged in as <Text size="sm" weight="semibold">{account.email}</Text>, a LekkerFix admin.
      </Text>
      <View style={{ gap: 12 }}>
        <Button variant="brand" icon={ExternalLink} onPress={() => void openAdmin()} fullWidth testID="open-admin">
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
      </View>
      <Card style={{ gap: 4 }}>
        <Text weight="semibold">Run a business yourself too?</Text>
        <Text size="sm" color="inkSoft">
          You only need a business profile if you also offer services on LekkerFix.
        </Text>
        <Button size="sm" variant="secondary" onPress={onSetUpBusiness} style={{ marginTop: 8 }} testID="admin-set-up">
          Set up a business
        </Button>
      </Card>
    </Screen>
  );
}

// A line at the top of the dashboard for an admin who also has a business.
export function AdminNote() {
  return (
    <CanvasNotice
      icon={ShieldCheck}
      action={
        <Button size="sm" variant="secondary" icon={ExternalLink} onPress={() => void openAdmin()}>
          Open the admin area
        </Button>
      }
    >
      You're logged in as a LekkerFix admin. Admin tools are on the website.
    </CanvasNotice>
  );
}
