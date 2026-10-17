import { useState, type ReactNode } from "react";
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from "react-native";
import { CircleAlert, Inbox, WifiOff, type LucideIcon } from "lucide-react-native";
import { ApiError, errorMessage } from "@/lib/api";
import { colors, radii } from "@/lib/theme";
import { Button } from "./button";
import { Text } from "./text";

// Nothing to show yet, with what to do about it, like the website's
// "rounded-3xl bg-white p-8 text-center ring-1 ring-line" boxes.
export function EmptyState({
  icon: Icon = Inbox,
  title,
  message,
  action,
  style,
}: {
  icon?: LucideIcon;
  title: string;
  message?: ReactNode;
  action?: ReactNode; // usually a <Button>
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { alignItems: "center", gap: 8, padding: 32, borderRadius: radii["3xl"], borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
        style,
      ]}
    >
      <View style={{ width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
        <Icon size={24} color={colors.inkSoft} />
      </View>
      <Text size="lg" weight="semibold" align="center" accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        typeof message === "string" ? (
          <Text color="inkSoft" align="center">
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
      <ActivityIndicator size="large" color={colors.brand500} />
      <Text size="sm" color="inkSoft">
        {label}
      </Text>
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
      <View style={{ width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.red50, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
        {offline ? <WifiOff size={24} color={colors.red700} /> : <CircleAlert size={24} color={colors.red700} />}
      </View>
      <Text size="lg" weight="semibold" align="center">
        {title ?? (offline ? "You're offline" : "Something went wrong")}
      </Text>
      <Text color="inkSoft" align="center" style={{ maxWidth: 360 }}>
        {text}
      </Text>
      {onRetry ? (
        <Button onPress={retry} loading={retrying} variant="secondary" style={{ marginTop: 12, alignSelf: "center" }}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}
