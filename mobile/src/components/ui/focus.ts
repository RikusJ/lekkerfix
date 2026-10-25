import { useState } from "react";
import { Platform, useWindowDimensions, type ScrollView, type View, type ViewStyle, type ScrollViewInstance, type ViewInstance } from "react-native";
import { colors, largeTextScale } from "@/lib/theme";

// Keyboard, D-pad and Switch Access focus on something you tap, for the
// focus ring. On the web a tap focuses too, so there only keyboard focus
// (the browser's :focus-visible) counts.
//
//   const { focused, focusProps } = useFocusRing();
//   <Pressable {...focusProps} style={[box, focusOutline(focused)]} />
export function useFocusRing() {
  const [focused, setFocused] = useState(false);
  return {
    focused,
    focusProps: {
      onFocus: (e: unknown) => setFocused(Platform.OS !== "web" || focusVisible(e)),
      onBlur: () => setFocused(false),
    },
  };
}

function focusVisible(e: unknown) {
  const target = (e as { target?: { matches?: (selector: string) => boolean } } | undefined)?.target;
  try {
    return target?.matches?.(":focus-visible") ?? true;
  } catch {
    return true;
  }
}

// The focus ring: 3dp of ink, 3dp outside the box, so nothing moves.
// onDark: the light ring, for things on cocoa or brand700.
export function focusOutline(focused: boolean, onDark = false): ViewStyle {
  if (!focused) return {};
  return { outlineWidth: 3, outlineStyle: "solid", outlineOffset: 3, outlineColor: onDark ? colors.onDark : colors.focusRing };
}

// True while the phone's text is 130% or larger (the same number as
// PixelRatio.getFontScale()). Two-column grids become one column and
// side-by-side buttons stack. Updates when the setting changes.
//
//   const large = useLargeText();
//   <View style={{ flexDirection: large ? "column" : "row", gap: 8 }}>
export function useLargeText() {
  return useWindowDimensions().fontScale >= largeTextScale;
}

// Scrolls a ScrollView so a view anywhere inside it sits `gap` below the
// top, such as the first field with a problem.
//
//   scrollToView(scrollRef.current, fieldRef.current);
export function scrollToView(scroll: ScrollViewInstance | null, view: ViewInstance | null, gap = 24) {
  // getInnerViewRef is on every ScrollView (native and web) but missing
  // from React Native's typings.
  const content = (scroll as unknown as { getInnerViewRef?: () => ViewInstance | null } | null)?.getInnerViewRef?.();
  if (!scroll || !view || !content) return;
  view.measureLayout(content, (_x, y) => scroll.scrollTo({ y: Math.max(0, y - gap), animated: true }), () => {});
}
