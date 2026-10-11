import { Droplets, Hammer, KeyRound, Plug, WashingMachine, Home, type LucideProps } from "lucide-react";
import type { TradeSlug } from "@/lib/data";

const icons: Record<TradeSlug, React.ComponentType<LucideProps>> = {
  plumbing: Droplets,
  electrical: Plug,
  handyman: Hammer,
  locksmith: KeyRound,
  appliances: WashingMachine,
  roofing: Home,
};

export function TradeIcon({ trade, ...props }: { trade: TradeSlug } & LucideProps) {
  const Icon = icons[trade];
  return <Icon {...props} />;
}
