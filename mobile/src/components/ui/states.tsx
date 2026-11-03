import { useState, type ReactNode } from "react";
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from "react-native";
import { CircleAlert, Inbox, RotateCw, WifiOff, type LucideIcon } from "lucide-react-native";
import { ApiError, errorMessage } from "@/lib/api";
import { colors, radii, shadows } from "@/lib/theme";
import { Button } from "./button";
import { Text } from "./text";

// Nothing to show yet, with what to do about it: a white panel with a
// pale green tile, a title, a line or two and usually a Button.
export function EmptyState({
  icon: Icon = Inbox,
  title,
  message,
  action,
  testID,
  style,
}: {
  icon?: LucideIcon;
  title: string;
  message?: ReactNode;
  action?: ReactNode; // usually a <Button>
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      testID={testID}
      style={[
        { alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 28, borderRadius: radii.panel, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, ...shadows.card },
        style,
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: 64, height: 64, borderRadius: radii.card, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center", marginBottom: 4 }}
      >
        <Icon size={30} color={colors.brand700} />
      </View>
      <Text size="xl" weight="bold" align="center" accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        typeof message === "string" ? (
          <Text color="inkSoft" align="center" style={{ maxWidth: 360 }}>
            {message}
          </Text>
        ) : (
          message
        )
      ) : null}
      {action ? <View style={{ marginTop: 12, alignItems: "center" }}>{action}</View> : null}
    </View>
  );
}

// A spinner filling the screen, for the first load.
export function LoadingView({ label = "Loading…", style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[{ flex: 1, minHeight: 200, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }, style]}
    >
      <ActivityIndicator size="large" color={colors.brand600} />
      <Text color="inkSoft">{label}</Text>
    </View>
  );
}

// Loading failed: says why (an ApiError's message, or `message`) with a
// "Try again" button. Offline gets its own picture and title.
export function ErrorView({
  error,
  message,
  title,
  onRetry,
  style,
}: {
  error?: unknown;
  message?: string;
  title?: string;
  onRetry?: () => unknown;
  style?: StyleProp<ViewStyle>;
}) {
  const [retrying, setRetrying] = useState(false);
  const offline = error instanceof ApiError && error.offline;
  const text = message ?? (error === undefined ? "Something went wrong. Try again in a moment." : errorMessage(error));

  async function retry() {
    if (!onRetry) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <View accessibilityRole="alert" style={[{ flex: 1, minHeight: 240, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 }, style]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: 64, height: 64, borderRadius: radii.card, backgroundColor: colors.dangerTint, alignItems: "center", justifyContent: "center", marginBottom: 4 }}
      >
        {offline ? <WifiOff size={30} color={colors.danger} /> : <CircleAlert size={30} color={colors.danger} />}
      </View>
      <Text size="xl" weight="bold" align="center">
        {title ?? (offline ? "You're offline" : "Something went wrong")}
      </Text>
      <Text color="inkSoft" align="center" style={{ maxWidth: 360 }}>
        {text}
      </Text>
      {onRetry ? (
        <Button onPress={retry} loading={retrying} variant="secondary" icon={RotateCw} style={{ marginTop: 12, alignSelf: "center" }}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}
