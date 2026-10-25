import { View } from "react-native";
import {
  AppWindow,
  Axe,
  Baby,
  BrickWall,
  Bug,
  Cctv,
  Cylinder,
  DoorOpen,
  Droplets,
  Flame,
  Frame,
  Grid3x3,
  Hammer,
  HandHelping,
  HardHat,
  House,
  KeyRound,
  PaintRoller,
  PawPrint,
  Plug,
  Ruler,
  Snowflake,
  Sofa,
  Sparkles,
  SprayCan,
  Sun,
  Trash2,
  Trees,
  Truck,
  Tv,
  Umbrella,
  WashingMachine,
  Waves,
  type LucideIcon,
  type LucideProps,
} from "lucide-react-native";
import type { ServiceIcon as IconKey } from "@shared/types";
import { colors, radii } from "@/lib/theme";

// The same icons as the website (src/components/service-icon.tsx).
const icons: Record<IconKey, LucideIcon> = {
  droplets: Droplets,
  plug: Plug,
  hammer: Hammer,
  key: KeyRound,
  "washing-machine": WashingMachine,
  house: House,
  "paint-roller": PaintRoller,
  ruler: Ruler,
  grid: Grid3x3,
  glass: Frame,
  sparkles: Sparkles,
  "spray-can": SprayCan,
  sofa: Sofa,
  "app-window": AppWindow,
  bug: Bug,
  trees: Trees,
  waves: Waves,
  axe: Axe,
  "brick-wall": BrickWall,
  snowflake: Snowflake,
  sun: Sun,
  "door-open": DoorOpen,
  cctv: Cctv,
  tv: Tv,
  truck: Truck,
  trash: Trash2,
  "hard-hat": HardHat,
  umbrella: Umbrella,
  baby: Baby,
  "paw-print": PawPrint,
  flame: Flame,
  tank: Cylinder,
  "hand-helping": HandHelping,
};

export function ServiceIcon({ icon, size = 22, color = colors.inkSoft, ...props }: { icon: IconKey } & LucideProps) {
  const Icon = icons[icon] ?? Hammer;
  return <Icon size={size} color={color} {...props} />;
}

// A service's icon in ember on a peach rounded square, as on the service
// tiles and in lists of services. Decorative: the service's name is
// always next to it.
export function ServiceDisc({ icon, size = 44 }: { icon: IconKey; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: Math.min(radii.input, size / 3),
        backgroundColor: colors.brand100,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <ServiceIcon icon={icon} size={Math.round(size * 0.55)} color={colors.brand600} />
    </View>
  );
}
