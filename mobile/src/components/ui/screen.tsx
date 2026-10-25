import { useContext, type ReactNode, type Ref } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { colors, gutter } from "@/lib/theme";

// Every screen's frame: the cream background, side margins, scrolling, the
// keyboard and the phone's edges (the header and tab bar already keep
// clear of the top and bottom; Screen pads whatever is left).
//
//   <Screen refreshing={refreshing} onRefresh={reload} footer={<Button>Send</Button>}>
//     <Title>Your request</Title>
//     ...
//   </Screen>
export function Screen({
  children,
  scroll = true,
  padded = true,
  background = "canvas",
  refreshing,
  onRefresh,
  footer,
  safeTop = false,
  gap = 16,
  contentStyle,
  scrollRef,
  testID,
}: {
  children: ReactNode;
  // false: a plain View that fills the screen, for lists (FlatList) and
  // centred states (LoadingView, ErrorView).
  scroll?: boolean;
  // The 16px side margins and space at the top and bottom.
  padded?: boolean;
  background?: "white" | "canvas";
  // Pull-to-refresh (scroll only).
  refreshing?: boolean;
  onRefresh?: () => void;
  // Kept at the bottom on white, above the keyboard: the screen's main
  // button (size="lg", fullWidth) and at most a line under it.
  footer?: ReactNode;
  // Pad the top for the status bar, on a screen without a header.
  safeTop?: boolean;
  // Space between the direct children.
  gap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ScrollViewInstance>;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // The tab bar already sits above the phone's navigation bar.
  const bottomInset = inTabs ? 0 : insets.bottom;
  const bg = background === "canvas" ? colors.canvas : colors.white;

  const pad: ViewStyle = {
    paddingLeft: (padded ? gutter : 0) + insets.left,
    paddingRight: (padded ? gutter : 0) + insets.right,
    paddingTop: (padded ? gutter : 0) + (safeTop ? insets.top : 0),
    paddingBottom: (padded ? 24 : 0) + (footer ? 0 : bottomInset),
    gap,
  };

  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      testID={testID}
      style={{ flex: 1 }}
      contentContainerStyle={[{ flexGrow: 1 }, pad, contentStyle]}
      // Taps on suggestions and buttons work while the keyboard is open.
      keyboardShouldPersistTaps="handled"
      // Not on web: react-native-web treats every scroll as a drag, so a
      // scroll the page makes by itself would close a field mid-typing.
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : Platform.OS === "android" ? "on-drag" : "none"}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            colors={[colors.brand600]}
            tintColor={colors.brand600}
            progressBackgroundColor={colors.white}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View testID={testID} style={[{ flex: 1 }, pad, contentStyle]}>
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      // On both platforms: the app draws edge to edge, so Android no longer
      // shrinks the screen for the keyboard (softwareKeyboardLayoutMode in
      // app.json doesn't apply), and the fields and footer would end up
      // behind it. Where it does still shrink, the padding comes out as 0.
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={{ flex: 1, backgroundColor: bg }}
    >
      {body}
      {footer ? (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: colors.line,
            backgroundColor: colors.white,
            // A soft shadow upwards, so the footer floats over what scrolls.
            shadowColor: "#4a2c14",
            shadowOpacity: 0.06,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: -4 },
            elevation: 6,
            paddingTop: 12,
            paddingBottom: 12 + bottomInset,
            paddingLeft: gutter + insets.left,
            paddingRight: gutter + insets.right,
            gap: 8,
          }}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
