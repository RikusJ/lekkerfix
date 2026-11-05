// The root of the app: providers, the setup screen while mobile/.env is
// incomplete, and the stack every screen opens in. The tabs are in
// app/(tabs)/_layout.tsx.
import { DefaultTheme, Stack, ThemeProvider, router, type ErrorBoundaryProps, type Theme } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SetupScreen } from "@/components/setup-screen";
import { ErrorView, HeaderBack, HeaderHome, Screen } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { CatalogProvider } from "@/lib/catalog";
import { envProblems } from "@/lib/env";
import { useEffect } from "react";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { colors, fontFiles, fonts, type as typeScale } from "@/lib/theme";

const problems = envProblems();

// Keep the splash screen up until Plus Jakarta Sans has loaded, so no screen flashes
// in the system font first.
SplashScreen.preventAutoHideAsync().catch(() => {});

// A link that opens a screen straight away (like /jobs/[id]) still has the
// tabs under it, so Back leads into the app.
export const unstable_settings = { anchor: "(tabs)" };

// The navigators' colours: white screens, white bars, cool hairlines, and
// action blue wherever they draw the brand colour.
const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    primary: colors.brand600,
    background: colors.canvas,
    card: colors.white,
    text: colors.ink,
    border: colors.line,
    notification: colors.brand600,
  },
};

// Shared look for every screen's header (Premium Marketplace): a navy bar with a
// white bold 20sp title and "Back" in words, like the website's header. A screen sets its own title with
// <Stack.Screen options={{ title }} />.
const headerOptions = {
  headerStyle: { backgroundColor: colors.cocoa },
  headerTintColor: colors.onDark,
  headerTitleStyle: { fontSize: typeScale.xl.fontSize, fontFamily: fonts.bold, color: colors.onDark },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: "minimal" as const,
  headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? <HeaderBack onPress={() => router.back()} /> : null),
  contentStyle: { backgroundColor: colors.canvas },
};

// Screens a customer reaches from a search also get "Home" on the right, so
// there is always one tap back to the start.
const withHome = {
  headerRight: () => <HeaderHome onPress={() => router.dismissTo("/")} />,
};

export default function RootLayout() {
  // If a font can't load, the app carries on in the system font.
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const fontsSettled = fontsLoaded || Boolean(fontError);
  useEffect(() => {
    if (fontsSettled) SplashScreen.hideAsync().catch(() => {});
  }, [fontsSettled]);
  if (!fontsSettled) return null;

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
      <StatusBar style="light" />
      <AuthProvider>
        <CatalogProvider>
          <ThemeProvider value={navigationTheme}>
            <Stack screenOptions={headerOptions}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "LekkerFix" }} />
              <Stack.Screen name="pros/[slug]" options={{ title: "", ...withHome }} />
              <Stack.Screen name="request" options={{ title: "Request", ...withHome }} />
              <Stack.Screen name="jobs/[id]" options={{ title: "Your request", ...withHome }} />
              {/* The log-in and sign-up screens show only "Back": their own title says the rest. */}
              <Stack.Screen name="customer/signup" options={{ title: "" }} />
              <Stack.Screen name="business/login" options={{ title: "" }} />
              <Stack.Screen name="business/signup" options={{ title: "" }} />
              <Stack.Screen name="business/forgot-password" options={{ title: "" }} />
              <Stack.Screen name="business/how-it-works" options={{ title: "For businesses", ...withHome }} />
              <Stack.Screen name="business/leads/[id]" options={{ title: "Request" }} />
              <Stack.Screen name="business/schedule" options={{ title: "Schedule" }} />
              <Stack.Screen name="business/services/index" options={{ title: "Your services" }} />
              <Stack.Screen name="business/services/[id]" options={{ title: "Service" }} />
              <Stack.Screen name="business/profile" options={{ title: "Business profile" }} />
              <Stack.Screen name="business/account" options={{ title: "Account" }} />
              <Stack.Screen name="business/photos" options={{ title: "Photos" }} />
              <Stack.Screen name="welcome" options={{ title: "", headerBackVisible: false, gestureEnabled: false }} />
              <Stack.Screen name="auth-callback" options={{ headerShown: false, animation: "none" }} />
              <Stack.Screen name="+not-found" options={{ title: "Not found", ...withHome }} />
            </Stack>
          </ThemeProvider>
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
