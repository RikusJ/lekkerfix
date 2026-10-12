// The full catalog: every service group's services and the sample pros who
// offer them. Each group lives in its own file.
import type { Pro, Service, ServiceGroup } from "../types";
import { repairServices, repairPros } from "./repairs";
import { homeServices, homePros } from "./home";

export const groups: { slug: ServiceGroup; name: string; blurb: string }[] = [
  { slug: "repairs", name: "Repairs and trades", blurb: "When something breaks" },
  { slug: "home-help", name: "Cleaning and home help", blurb: "Help around the house" },
  { slug: "outdoor", name: "Garden and outdoor", blurb: "Gardens, pools and trees" },
  { slug: "install", name: "Installs and tech", blurb: "Power, security and comfort" },
  { slug: "moving", name: "Moving and removals", blurb: "Moving house and clearing out" },
];

export const services: Service[] = [...repairServices, ...homeServices];
export const pros: Pro[] = [...repairPros, ...homePros];
