// The customer's photos of the job: a grid of squares, and one shown full
// screen when tapped.
import { useState } from "react";
import { Image, Modal, Pressable, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { Text } from "@/components/ui";
import { colors, radii } from "@/lib/theme";

export function Photos({ photos, from }: { photos: string[]; from: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const { width } = useWindowDimensions();
  if (!photos.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text size="sm" weight="semibold" accessibilityRole="header">
        Photos
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {photos.map((src, i) => (
          <Pressable
            key={i}
            onPress={() => setOpen(i)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Photo ${i + 1} from ${from}`}
            accessibilityHint="Shows it full screen"
            style={({ pressed }) => ({ width: "31%", flexGrow: 1, maxWidth: "33%", aspectRatio: 1, opacity: pressed ? 0.8 : 1 })}
          >
            {/* Small data URLs saved with the request. */}
            <Image source={{ uri: src }} style={{ width: "100%", height: "100%", borderRadius: radii.xl, backgroundColor: colors.canvas }} resizeMode="cover" />
          </Pressable>
        ))}
      </View>

      <Modal visible={open !== null} onRequestClose={() => setOpen(null)} animationType="fade" statusBarTranslucent navigationBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }} edges={["top", "bottom", "left", "right"]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 16 }}>
            <Text size="sm" style={{ color: colors.white }}>
              {open !== null ? `Photo ${open + 1} of ${photos.length}` : ""}
            </Text>
            <Pressable
              onPress={() => setOpen(null)}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
            >
              <X size={24} color={colors.white} />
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
            <Text size="xs" align="center" style={{ color: "rgba(255, 255, 255, 0.6)", paddingBottom: 12 }}>
              Tap for the next photo
            </Text>
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}
