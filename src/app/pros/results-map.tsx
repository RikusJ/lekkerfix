"use client";

import Link from "next/link";
import { Star, X } from "lucide-react";
import { formatKm } from "@/components/pro-card";
import { Avatar } from "@/components/avatar";
import type { BusinessWithDistance } from "@/lib/data";
import { formatMoney } from "@/lib/config";

// Fresha's map beside the results: a pin for each business with its rating
// (or its lowest price, or "New"), the searched suburb as a blue dot, and
// a card over the map for the pin you pick. Pins sit on the business's
// suburb, never its exact address.

export type MapPin = BusinessWithDistance & { href: string };

export function pinLabel({ business }: BusinessWithDistance) {
  if (business.rating) return { star: true, text: business.rating.average.toFixed(1) };
  if (business.priceFrom) return { star: false, text: formatMoney(business.priceFrom.amount) };
  return { star: false, text: "New" };
}

export function ResultsMap({
  pins,
  active,
  hovered,
  onPick,
  center,
  raiseCard = false,
  className = "",
}: {
  pins: MapPin[];
  active?: string;
  hovered?: string;
  onPick: (slug: string | undefined) => void;
  center?: { lat: number; lng: number; name?: string };
  // Leave room under the picked business's card (the phone's List button).
  raiseCard?: boolean;
  className?: string;
}) {
  const picked = pins.find((p) => p.business.slug === active);
  return (
    <div className={`relative overflow-hidden rounded-[22px] bg-[#eef2f1] ${className}`} data-testid="results-map">
      <MapDrawing />
      {center && (
        <span className="absolute -translate-x-1/2 -translate-y-1/2" style={place(center)}>
          <span className="block size-5 rounded-full border-[3px] border-white bg-sky-600 shadow-[0_0_0_10px_rgb(2_132_199/0.18)]" />
        </span>
      )}
      {pins.map((p, i) => {
        const { lat, lng } = p.business;
        if (lat === null || lng === null) return null;
        const { star, text } = pinLabel(p);
        const on = p.business.slug === active || p.business.slug === hovered;
        return (
          <button
            key={p.business.slug}
            type="button"
            onClick={() => onPick(p.business.slug === active ? undefined : p.business.slug)}
            aria-label={`${p.business.name}, ${star ? `rated ${text}` : text}`}
            aria-pressed={p.business.slug === active}
            className={`absolute flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold shadow-[0_2px_8px_rgb(0_0_0/0.25)] transition ${
              on ? "z-10 scale-115 bg-brand-600 text-white" : "bg-ink text-white hover:bg-brand-700"
            }`}
            style={place(nudge(lat, lng, i))}
          >
            {star && <Star className="size-3.5 fill-current" aria-hidden />}
            {text}
            <span
              aria-hidden
              className={`absolute left-1/2 top-full size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ${on ? "bg-brand-600" : "bg-ink"}`}
            />
          </button>
        );
      })}

      {picked && (
        <div className={`absolute inset-x-3 ${raiseCard ? "bottom-20" : "bottom-3"} sm:left-auto sm:right-4 sm:w-80`}>
          <div className="relative rounded-[18px] bg-white p-3 shadow-panel">
            <button
              type="button"
              onClick={() => onPick(undefined)}
              className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/90 text-ink"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
            <Link href={picked.href} className="flex gap-3">
              <span className="size-20 shrink-0 overflow-hidden rounded-xl bg-sand">
                {picked.business.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={picked.business.cover} alt="" className="size-full object-cover" />
                ) : (
                  <span className="grid size-full place-items-center">
                    <Avatar name={picked.business.name} color={picked.business.color} logo={picked.business.logo} size="size-12" />
                  </span>
                )}
              </span>
              <span className="min-w-0 pr-6">
                <span className="block font-bold leading-snug">{picked.business.name}</span>
                {picked.business.rating && (
                  <span className="flex items-center gap-1 text-body-sm font-bold">
                    <Star className="size-4 fill-amber-500 text-amber-600" aria-hidden />
                    {picked.business.rating.average.toFixed(1)}
                    <span className="font-normal text-ink-soft">({picked.business.rating.count})</span>
                  </span>
                )}
                <span className="block text-body-sm text-ink-soft">
                  {picked.km !== undefined ? `${formatKm(picked.km)} · ` : ""}
                  {picked.business.base}
                </span>
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

// PREVIEW ONLY: a drawing of Cape Town's southern suburbs standing in for
// the real street map, which can't load in the preview environment.
const BOX = { west: 18.36, east: 18.56, north: -33.895, south: -34.07 };

function xy(lng: number, lat: number) {
  return [((lng - BOX.west) / (BOX.east - BOX.west)) * 1000, ((BOX.north - lat) / (BOX.north - BOX.south)) * 1000];
}

function place({ lat, lng }: { lat: number; lng: number }) {
  const [x, y] = xy(lng, lat);
  return { left: `${x / 10}%`, top: `${y / 10}%` };
}

// Businesses in the same suburb share a point; spread them a little.
function nudge(lat: number, lng: number, i: number) {
  const a = (i * 137.5 * Math.PI) / 180;
  return { lat: lat + Math.sin(a) * 0.0025 * (i % 3), lng: lng + Math.cos(a) * 0.003 * (i % 3) };
}

const path = (pts: [number, number][], close = false) =>
  pts.map(([lng, lat], i) => `${i ? "L" : "M"}${xy(lng, lat).join(",")}`).join(" ") + (close ? " Z" : "");

const sea: [number, number][] = [
  [18.3, -33.85], [18.6, -33.85], [18.6, -33.888], [18.5, -33.892], [18.48, -33.905], [18.46, -33.918], [18.445, -33.917],
  [18.43, -33.912], [18.42, -33.904], [18.405, -33.9], [18.39, -33.912], [18.378, -33.928], [18.372, -33.948],
  [18.376, -33.968], [18.366, -33.995], [18.36, -34.03], [18.3, -34.1],
];
const park: [number, number][] = [
  [18.388, -33.93], [18.405, -33.935], [18.425, -33.948], [18.44, -33.965], [18.442, -33.99], [18.435, -34.012],
  [18.42, -34.035], [18.4, -34.04], [18.388, -34.01], [18.385, -33.975], [18.38, -33.95],
];
const roads: { pts: [number, number][]; big?: boolean }[] = [
  { pts: [[18.425, -33.925], [18.45, -33.935], [18.462, -33.952], [18.468, -33.975], [18.462, -34.0], [18.458, -34.03], [18.452, -34.07]], big: true },
  { pts: [[18.425, -33.925], [18.47, -33.932], [18.51, -33.94], [18.56, -33.955]], big: true },
  { pts: [[18.485, -33.915], [18.49, -33.95], [18.492, -33.985], [18.485, -34.03], [18.478, -34.07]], big: true },
  { pts: [[18.44, -33.928], [18.465, -33.945], [18.468, -33.965], [18.466, -33.99], [18.468, -34.02], [18.472, -34.06]] },
  { pts: [[18.43, -34.03], [18.455, -34.02], [18.49, -34.015], [18.56, -34.01]] },
  { pts: [[18.47, -33.97], [18.5, -33.968], [18.56, -33.965]] },
  { pts: [[18.462, -33.995], [18.43, -34.0], [18.41, -34.01]] },
  { pts: [[18.39, -33.915], [18.42, -33.92], [18.44, -33.928]] },
];
const labels: [string, number, number][] = [
  ["CITY CENTRE", 18.418, -33.922], ["WOODSTOCK", 18.448, -33.925], ["OBSERVATORY", 18.472, -33.937],
  ["RONDEBOSCH", 18.48, -33.96], ["NEWLANDS", 18.448, -33.975], ["CLAREMONT", 18.474, -33.982],
  ["KENILWORTH", 18.482, -33.995], ["WYNBERG", 18.47, -34.008], ["CONSTANTIA", 18.425, -34.025],
  ["PINELANDS", 18.51, -33.935], ["ATHLONE", 18.515, -33.962], ["PLUMSTEAD", 18.482, -34.025],
  ["TOKAI", 18.445, -34.058], ["SEA POINT", 18.392, -33.913], ["CAMPS BAY", 18.38, -33.952], ["TABLE MOUNTAIN", 18.405, -33.965],
];

function MapDrawing() {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <rect width="1000" height="1000" fill="#f5f3ef" />
      {/* a faint street grid */}
      {Array.from({ length: 40 }, (_, i) => (
        <path key={`h${i}`} d={`M0 ${i * 25 + 8} L1000 ${i * 25 - 6}`} stroke="#ebe7e1" strokeWidth="1.5" />
      ))}
      {Array.from({ length: 40 }, (_, i) => (
        <path key={`v${i}`} d={`M${i * 25 + 5} 0 L${i * 25 - 10} 1000`} stroke="#ebe7e1" strokeWidth="1.5" />
      ))}
      <path d={path(park, true)} fill="#cfe8c9" />
      {roads.map((r, i) => (
        <g key={i}>
          <path d={path(r.pts)} fill="none" stroke="#e3dccf" strokeWidth={r.big ? 14 : 9} strokeLinecap="round" strokeLinejoin="round" />
          <path d={path(r.pts)} fill="none" stroke={r.big ? "#fde7b0" : "#ffffff"} strokeWidth={r.big ? 9 : 5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
      <path d={path(sea, true)} fill="#a9dcef" />
      {labels.map(([name, lng, lat]) => {
        const [x, y] = xy(lng, lat);
        return (
          <text key={name} x={x} y={y} textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1.5" fill={name === "TABLE MOUNTAIN" ? "#4d7a45" : "#8a7f73"}>
            {name}
          </text>
        );
      })}
    </svg>
  );
}
