import {
  AppWindow,
  Axe,
  Baby,
  Bug,
  BrickWall,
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
  type LucideProps,
} from "lucide-react";
import type { ServiceIcon as IconKey } from "@/lib/types";

const icons: Record<IconKey, React.ComponentType<LucideProps>> = {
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

export function ServiceIcon({ icon, ...props }: { icon: IconKey } & LucideProps) {
  const Icon = icons[icon] ?? Hammer;
  return <Icon {...props} />;
}

// The service's icon on a pale green tile, for service tiles and rows.
export function ServiceIconDisc({ icon, className = "size-12 rounded-card" }: { icon: IconKey; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center bg-brand-100 text-brand-600 ${className}`} aria-hidden>
      <ServiceIcon icon={icon} className="size-[50%]" strokeWidth={2} />
    </span>
  );
}
