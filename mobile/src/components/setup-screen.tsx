import type { ReactNode } from "react";
import { View } from "react-native";
import { Settings } from "lucide-react-native";
import { Card, Logo, Notice, Screen, Text, Title } from "@/components/ui";
import type { EnvProblem } from "@/lib/env";
import { colors, radii } from "@/lib/theme";

// Shown instead of the app while mobile/.env is missing a setting, so the
// founder sees what to fill in rather than a blank or broken app.
export function SetupScreen({ problems }: { problems: EnvProblem[] }) {
  return (
    <Screen background="canvas" safeTop gap={20} testID="setup-screen">
      <Logo />
      <Title eyebrow="Almost there" subtitle="The app needs to know where the LekkerFix website and its Supabase project are.">
        Finish setting up the app
      </Title>

      <Notice tone="warning" icon={Settings} title={problems.length === 1 ? "One setting needs filling in" : `${problems.length} settings need filling in`}>
        <View style={{ gap: 8 }}>
          {problems.map((p) => (
            <View key={p.name} style={{ gap: 2 }}>
              <Code>{p.name}</Code>
              <Text size="sm" style={{ color: colors.amber900 }}>
                {p.problem}
              </Text>
            </View>
          ))}
        </View>
      </Notice>

      <Card style={{ gap: 12 }}>
        <Text weight="semibold">How to fix it</Text>
        <Step n={1}>
          In the <Code>mobile</Code> folder, copy <Code>.env.example</Code> to <Code>.env</Code>.
        </Step>
        <Step n={2}>
          Fill in the three values. On a phone, the website's address is your PC's network address, like http://192.168.1.20:3000, or the live site.
        </Step>
        <Step n={3}>
          Stop <Code>npx expo start</Code> and start it again, then reload the app.
        </Step>
        <Text size="sm" color="inkSoft">
          The steps are in mobile/README.md.
        </Text>
      </Card>
    </Screen>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: radii.full, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
        <Text size="xs" weight="semibold" color="brand700">
          {n}
        </Text>
      </View>
      <Text size="sm" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <Text size="sm" weight="semibold" style={{ fontFamily: "monospace", color: colors.ink }}>
      {children}
    </Text>
  );
}
