// The four tabs. The 4th is "Account" for people who aren't logged in and
// for customers, and "My business" for business and admin accounts.
import { createContext, useCallback, useContext, useState } from "react";
import { View, useWindowDimensions, type ColorValue } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { BriefcaseBusiness, CircleUserRound, ClipboardList, House, Search } from "lucide-react-native";
import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Logo, Text } from "@/components/ui";
import { isCustomer, useAuth } from "@/lib/auth";
import { customerHref } from "@/lib/routes";
import { colors, fonts, radii, type as typeScale } from "@/lib/theme";

// The labels grow with the phone's text size up to 130%, then stop, so
// four of them still fit side by side.
const LABEL_MAX_SCALE = 1.3;
// About the width of the longest label ("My business", bold Roboto) per sp,
// for the first guess at the bar's height. Each label then reports how many
// lines it really took, since fonts differ by phone (and on the web).
const LABEL_WIDTH_PER_SP = 5.5;
const LABEL_LINE_HEIGHT = 21;
const PILL = { width: 64, height: 34 };
// A label may use the whole width of its tab, less a hair so neighbours
// never touch (the tab's own padding is given back with negative margins).
const labelWidth = (screenWidth: number) => screenWidth / 4 - 2;

// The current tab gets a pale green box behind a deep green icon (and a
// bold label), so it never relies on colour alone.
function tabIcon(Icon: LucideIcon) {
  function TabIcon({ focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View
        style={{
          ...PILL,
          borderRadius: radii.input,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: focused ? colors.brand100 : colors.transparent,
        }}
      >
        <Icon size={26} color={focused ? colors.brand700 : colors.inkSoft} strokeWidth={focused ? 2.4 : 2} />
      </View>
    );
  }
  return TabIcon;
}

// Labels tell the bar how many lines they wrapped onto, so the bar grows
// to fit a two-line label instead of cutting off its second line.
const ReportLines = createContext<(label: string, lines: number) => void>(() => {});

function TabLabel({ focused, children }: { focused: boolean; children: string }) {
  const { width, fontScale } = useWindowDimensions();
  const report = useContext(ReportLines);
  const lineHeight = LABEL_LINE_HEIGHT * Math.min(fontScale, LABEL_MAX_SCALE);
  return (
    <Text
      size="xs"
      weight={focused ? "bold" : "medium"}
      color={focused ? "ink" : "inkSoft"}
      align="center"
      maxFontSizeMultiplier={LABEL_MAX_SCALE}
      numberOfLines={2}
      onLayout={(e) => report(children, Math.max(1, Math.round(e.nativeEvent.layout.height / lineHeight)))}
      // The whole width of the tab, not just inside its padding. The explicit
      // maxWidth also replaces the web's "100% of the padded tab" cap. A
      // slightly tighter letter spacing keeps bold "My business" on one line
      // on most phones; on a narrow one it wraps and the bar grows.
      style={{
        lineHeight: LABEL_LINE_HEIGHT,
        letterSpacing: -0.2,
        marginTop: 4,
        marginHorizontal: -4,
        maxWidth: labelWidth(width),
        flexShrink: 0,
      }}
    >
      {children}
    </Text>
  );
}

const accountTab = { title: "Account", tabBarIcon: tabIcon(CircleUserRound) };
const businessTab = { title: "My business", tabBarIcon: tabIcon(BriefcaseBusiness) };

export default function TabsLayout() {
  const { session, account } = useAuth();
  // While a logged-in account loads (or can't be loaded), the tab keeps what
  // it last showed: "Account" when the app has just opened.
  const known = !session ? false : account ? !isCustomer(account) : null;
  const [wasBusiness, setWasBusiness] = useState(false);
  if (known !== null && known !== wasBusiness) setWasBusiness(known);
  const fourth = (known ?? wasBusiness) ? businessTab : accountTab;
  const insets = useSafeAreaInsets();
  // 76dp at the default text size. Large text wraps the longer labels
  // ("My requests") onto two lines, so the bar grows to fit them: a guess
  // from the screen width first, then the lines the labels really took.
  const { width, fontScale } = useWindowDimensions();
  const labelScale = Math.min(fontScale, LABEL_MAX_SCALE);
  const guess = typeScale.xs.fontSize * labelScale * LABEL_WIDTH_PER_SP > labelWidth(width) ? 2 : 1;
  const sizeKey = `${width}x${labelScale}`;
  const [measured, setMeasured] = useState({ key: sizeKey, lines: {} as Record<string, number> });
  const report = useCallback(
    (label: string, lines: number) =>
      setMeasured((m) => {
        const now = m.key === sizeKey ? m.lines : {};
        if (m.key === sizeKey && now[label] === lines) return m;
        return { key: sizeKey, lines: { ...now, [label]: lines } };
      }),
    [sizeKey],
  );
  // Only the labels showing now: the 4th tab's old label ("Account" before
  // logging in) no longer counts.
  const titles = ["Home", "Find a pro", "My requests", fourth.title];
  const seen = measured.key === sizeKey ? titles.flatMap((t) => measured.lines[t] ?? []) : [];
  const labelLines = seen.length ? Math.max(...seen) : guess;
  const barHeight = Math.max(76, Math.ceil(20 + PILL.height + 4 + labelLines * LABEL_LINE_HEIGHT * labelScale));
  return (
    <ReportLines.Provider value={report}>
      <Tabs
        screenOptions={{
          // The slate header, the same as the stack's in app/_layout.tsx.
          headerStyle: { backgroundColor: colors.cocoa },
          headerTintColor: colors.onDark,
          headerTitleStyle: { ...typeScale.xl, fontFamily: fonts.bold, color: colors.onDark },
          headerShadowVisible: false,
          tabBarLabelPosition: "below-icon",
          tabBarLabel: TabLabel,
          tabBarIconStyle: PILL,
          // Counts (tabBarBadge on a tab): green with white figures, at the
          // pill's top right, a fixed size so the number stays inside it.
          tabBarBadgeStyle: {
            backgroundColor: colors.brand600,
            color: colors.white,
            fontSize: 16,
            fontFamily: fonts.bold,
            lineHeight: 24,
            height: 24,
            minWidth: 24,
            borderRadius: 12,
            paddingHorizontal: 5,
            top: -2,
            end: 6,
          },
          tabBarAllowFontScaling: false,
          tabBarStyle: {
            backgroundColor: colors.white,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            height: barHeight + insets.bottom,
            paddingTop: 5,
            paddingBottom: 5 + insets.bottom,
            shadowColor: colors.cocoa,
            shadowOpacity: 0.06,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: -4 },
          },
          // Keeps the tabs from riding up on the keyboard on Android.
          tabBarHideOnKeyboard: true,
          sceneStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            headerTitle: () => <Logo light />,
            headerTitleAlign: "left",
            // Like Fresha's header: Log in at the top right until you are.
            headerRight: session
              ? undefined
              : () => (
                  <View style={{ marginRight: 12 }}>
                    <Button variant="outlineLight" size="sm" onPress={() => router.push(customerHref.login)} testID="header-login">
                      Log in
                    </Button>
                  </View>
                ),
            tabBarIcon: tabIcon(House),
          }}
        />
        <Tabs.Screen name="find" options={{ title: "Find a pro", tabBarIcon: tabIcon(Search) }} />
        <Tabs.Screen name="requests" options={{ title: "My requests", tabBarIcon: tabIcon(ClipboardList) }} />
        <Tabs.Screen name="business" options={{ ...fourth, tabBarButtonTestID: "tabbar-account" }} />
      </Tabs>
    </ReportLines.Provider>
  );
}
