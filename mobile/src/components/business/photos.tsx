// The customer's photos of the job: a grid of squares, and one shown full
// screen when tapped.
import { useState } from "react";
import { Image, Modal, Pressable, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { Heading, Text, focusOutline, useFocusRing } from "@/components/ui";
import { colors, radii, touchTarget } from "@/lib/theme";

function Thumb({ src, label, onPress }: { src: string; label: string; onPress: () => void }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      accessibilityHint="Shows it full screen"
      style={({ pressed }) => [
        { width: "31%", flexGrow: 1, maxWidth: "33%", aspectRatio: 1, borderRadius: radii.input, opacity: pressed ? 0.8 : 1 },
        focusOutline(focused),
      ]}
    >
      {/* Small data URLs saved with the request. */}
      <Image
        source={{ uri: src }}
        style={{ width: "100%", height: "100%", borderRadius: radii.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas }}
        resizeMode="cover"
      />
    </Pressable>
  );
}

export function Photos({ photos, from }: { photos: string[]; from: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const { width } = useWindowDimensions();
  const closer = useFocusRing();
  if (!photos.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Heading size="lg">Photos</Heading>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {photos.map((src, i) => (
          <Thumb key={i} src={src} label={`Photo ${i + 1} from ${from}`} onPress={() => setOpen(i)} />
        ))}
      </View>

      <Modal visible={open !== null} onRequestClose={() => setOpen(null)} animationType="fade" statusBarTranslucent navigationBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }} edges={["top", "bottom", "left", "right"]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 16, paddingRight: 8, paddingVertical: 4 }}>
            <Text style={{ color: colors.onDark }}>{open !== null ? `Photo ${open + 1} of ${photos.length}` : ""}</Text>
            <Pressable
              onPress={() => setOpen(null)}
              {...closer.focusProps}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => [
                {
                  minHeight: touchTarget,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  borderRadius: radii.input,
                  borderWidth: 2,
                  borderColor: colors.onDark,
                  backgroundColor: pressed ? "rgba(255, 247, 238, 0.14)" : undefined,
                },
                focusOutline(closer.focused, true),
              ]}
            >
              <X size={22} color={colors.onDark} strokeWidth={2.25} />
              <Text weight="bold" style={{ color: colors.onDark }}>
                Close
              </Text>
            </Pressable>
          </View>
          <Pressable
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
            onPress={() => setOpen(open === null ? null : (open + 1) % photos.length)}
            accessibilityLabel={photos.length > 1 ? "Next photo" : undefined}
          >
            {open !== null ? (
              <Image source={{ uri: photos[open] }} style={{ width, height: "100%" }} resizeMode="contain" accessibilityLabel={`Photo ${open + 1} from ${from}`} />
            ) : null}
          </Pressable>
          {photos.length > 1 ? (
            <Text align="center" style={{ color: colors.onDark, paddingBottom: 12 }}>
              Tap the photo to see the next one
            </Text>
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}
