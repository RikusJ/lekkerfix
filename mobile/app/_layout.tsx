// The root of the app: providers, the setup screen while mobile/.env is
// incomplete, and the stack every screen opens in. The tabs are in
// app/(tabs)/_layout.tsx.
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SetupScreen } from "@/components/setup-screen";
import { ErrorView, Screen } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { CatalogProvider } from "@/lib/catalog";
import { envProblems } from "@/lib/env";
import { colors } from "@/lib/theme";

const problems = envProblems();

// A link that opens a screen straight away (like /jobs/[id]) still has the
// tabs under it, so Back leads into the app.
export const unstable_settings = { anchor: "(tabs)" };

// Shared look for every screen's header. A screen sets its own title with
// <Stack.Screen options={{ title }} />.
const headerOptions = {
  headerStyle: { backgroundColor: colors.white },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontWeight: "600" as const, color: colors.ink },
  headerShadowVisible: true,
  headerBackButtonDisplayMode: "minimal" as const,
  contentStyle: { backgroundColor: colors.white },
};

export default function RootLayout() {
  if (problems.length) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SetupScreen problems={problems} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <CatalogProvider>
          <Stack screenOptions={headerOptions}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "LekkerFix" }} />
            <Stack.Screen name="pros/[slug]" options={{ title: "" }} />
            <Stack.Screen name="request" options={{ title: "Request a pro" }} />
            <Stack.Screen name="jobs/[id]" options={{ title: "Your request" }} />
            <Stack.Screen name="business/login" options={{ title: "Log in" }} />
            <Stack.Screen name="business/signup" options={{ title: "List your business" }} />
            <Stack.Screen name="business/forgot-password" options={{ title: "Forgot your password?" }} />
            <Stack.Screen name="business/leads/[id]" options={{ title: "Request" }} />
            <Stack.Screen name="business/services/index" options={{ title: "Your services" }} />
            <Stack.Screen name="business/services/[id]" options={{ title: "Service" }} />
            <Stack.Screen name="business/profile" options={{ title: "Business profile" }} />
            <Stack.Screen name="business/account" options={{ title: "Account" }} />
            <Stack.Screen name="+not-found" options={{ title: "Not found" }} />
          </Stack>
        </CatalogProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Shown instead of a screen that crashed, with a way to try again.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <Screen scroll={false} safeTop>
        <ErrorView title="Something went wrong" message="Sorry, this screen hit a problem. Try again in a moment." onRetry={retry} />
      </Screen>
    </SafeAreaProvider>
  );
}
