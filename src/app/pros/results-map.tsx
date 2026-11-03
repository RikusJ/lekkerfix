"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Star, X } from "lucide-react";
import type { LngLatBounds, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { formatKm } from "@/components/pro-card";
import { Avatar } from "@/components/avatar";
import type { BusinessWithDistance } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { placeAt } from "@/lib/places";

// Fresha's map beside the results: a pin for each business with its rating
// (or its lowest price, or "New"), the searched place as a blue dot, and
// a card over the map for the pin you pick.
//
// The street map is MapLibre with OpenFreeMap's tiles: free, no account or
// key, from OpenStreetMap. Pins sit on the business's suburb, never on the
// exact address they gave us; businesses in the same suburb are fanned out
// around it so every pin can be tapped.

// Set NEXT_PUBLIC_MAP_STYLE to use another map look (any MapLibre style URL).
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";
// Served from public/ (see scripts/copy-map-worker.mjs).
const WORKER = "/maplibre-gl-worker.mjs";
// Cape Town, until we know where the pins are.
const START = { lng: 18.47, lat: -33.98, zoom: 10.5 };

export type MapPin = BusinessWithDistance & { href: string };

export function pinLabel({ business }: BusinessWithDistance) {
  if (business.rating) return { star: true, text: business.rating.average.toFixed(1) };
  if (business.priceFrom) return { star: false, text: formatMoney(business.priceFrom.amount) };
  return { star: false, text: "New" };
}

type Spot = { slug: string; lng: number; lat: number };

// Each pin goes on its business's suburb centre, never the exact address.
function spots(pins: MapPin[]): Spot[] {
  return pins.flatMap(({ business }) => {
    if (business.lat === null || business.lng === null) return [];
    const suburb = placeAt(business.base, { lat: business.lat, lng: business.lng });
    return [{ slug: business.slug, lng: suburb.lng, lat: suburb.lat }];
  });
}

// Small steps out from a pin's spot, nearest first, to try when it would
// cover another pin: right, left, up, down, then the corners, further out.
const NUDGES: [number, number][] = [[0, 0]];
for (let k = 1; k <= 4; k++) {
  for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    NUDGES.push([x * k * 36, y * k * 32]);
  }
}

// Move pins that would overlap (businesses in the same suburb, or nearby
// suburbs when zoomed out) just enough that each can be seen and tapped.
// Pins higher in the list keep their spot. Measured in screen pixels, so
// it's redone after every zoom.
function declutter(map: MapLibreMap, markers: Map<string, Marker>, order: string[]) {
  const taken: { x: number; y: number; w: number; h: number }[] = [];
  for (const slug of order) {
    const marker = markers.get(slug);
    if (!marker) continue;
    const at = map.project(marker.getLngLat());
    const { offsetWidth, offsetHeight } = marker.getElement();
    const w = offsetWidth + 4;
    const h = offsetHeight + 4;
    const fits = ([dx, dy]: [number, number]) => {
      const x = at.x + dx - w / 2;
      const y = at.y + dy - h;
      return !taken.some((t) => x < t.x + t.w && t.x < x + w && y < t.y + t.h && t.y < y + h);
    };
    const nudge = NUDGES.find(fits) ?? [0, 0];
    marker.setOffset(nudge);
    taken.push({ x: at.x + nudge[0] - w / 2, y: at.y + nudge[1] - h, w, h });
  }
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
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const [lib, setLib] = useState<typeof import("maplibre-gl")>();
  const [failed, setFailed] = useState(false);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  // Load the map code only in the browser, and only when a map is shown.
  useEffect(() => {
    let gone = false;
    let made: MapLibreMap | undefined;
    import("maplibre-gl")
      .then((maplibre) => {
        if (gone || !box.current) return;
        maplibre.setWorkerUrl(`${WORKER}?v=${maplibre.getVersion()}`);
        made = new maplibre.Map({
          container: box.current,
          style: STYLE,
          center: [START.lng, START.lat],
          zoom: START.zoom,
          minZoom: 7,
          maxZoom: 17,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          cooperativeGestures: false,
        });
        made.touchZoomRotate.disableRotation();
        made.keyboard.disableRotation();
        made.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        let styled = false;
        // Fewer shop and landmark icons, so the pins stand out, like Fresha's.
        made.on("style.load", () => {
          styled = true;
          for (const layer of made!.getStyle().layers) {
            if (/^poi/.test(layer.id)) made!.setLayoutProperty(layer.id, "visibility", "none");
          }
        });
        // A tap on the map itself (not a pin) closes the card.
        made.on("click", (e) => {
          if (!(e.originalEvent.target as Element | null)?.closest?.("[data-pin]")) pick.current(undefined);
        });
        made.on("error", (e) => {
          // Without the map's style there's nothing to draw on; say so
          // rather than leave an empty box. A tile that fails is fine.
          if (!styled) setFailed(true);
          console.warn("Map:", e.error?.message);
        });
        setLib(maplibre);
        setMap(made);
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      made?.remove();
    };
  }, []);

  const placed = spots(pins);
  const placedKey = placed.map((s) => `${s.slug}@${s.lng},${s.lat}`).join("|");
  // A box for each pin, made once the map is up and again when a pin moves;
  // React draws the pin into it and the map keeps it in place.
  const slots = useMemo(
    () =>
      map
        ? placed.map((s) => {
            const el = document.createElement("div");
            el.dataset.pin = s.slug;
            return { ...s, el };
          })
        : [],
    // placedKey stands in for placed: only redraw when a pin moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, placedKey],
  );
  const markers = useRef(new Map<string, Marker>());
  // The list's order, so the pins of the top results keep their spot.
  const order = useRef<string[]>([]);
  useEffect(() => {
    order.current = placed.map((s) => s.slug);
  });

  useEffect(() => {
    if (!map || !lib) return;
    const made = markers.current;
    for (const s of slots) {
      made.set(s.slug, new lib.Marker({ element: s.el, anchor: "bottom" }).setLngLat([s.lng, s.lat]).addTo(map));
    }
    return () => {
      made.forEach((m) => m.remove());
      made.clear();
    };
  }, [map, lib, slots]);

  // The searched place, as a blue dot.
  useEffect(() => {
    if (!map || !lib || !center) return;
    const el = document.createElement("div");
    el.className = "size-5 rounded-full border-[3px] border-white bg-sky-600 shadow-[0_0_0_10px_rgb(2_132_199/0.18)]";
    el.setAttribute("aria-hidden", "true");
    const marker = new lib.Marker({ element: el }).setLngLat([center.lng, center.lat]).addTo(map);
    return () => void marker.remove();
  }, [map, lib, center?.lat, center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Show every pin (and the searched place) whenever the results change.
  useEffect(() => {
    if (!map || !lib) return;
    const points = placed.map((s) => [s.lng, s.lat] as [number, number]);
    if (center) points.push([center.lng, center.lat]);
    if (!points.length) return;
    const bounds: LngLatBounds = points.reduce((b, p) => b.extend(p), new lib.LngLatBounds(points[0], points[0]));
    map.fitBounds(bounds, { padding: { top: 70, bottom: 50, left: 50, right: 50 }, maxZoom: 13.5, duration: 0 });
    declutter(map, markers.current, order.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, lib, placedKey, center?.lat, center?.lng]);

  useEffect(() => {
    if (!map) return;
    const tidy = () => declutter(map, markers.current, order.current);
    map.on("zoomend", tidy);
    map.on("resize", tidy);
    return () => {
      map.off("zoomend", tidy);
      map.off("resize", tidy);
    };
  }, [map]);

  // The picked or hovered pin sits on top of the others.
  useEffect(() => {
    markers.current.forEach((m, slug) => {
      m.getElement().style.zIndex = slug === active ? "3" : slug === hovered ? "2" : "1";
    });
  }, [slots, active, hovered]);

  const bySlug = new Map(pins.map((p) => [p.business.slug, p]));
  const picked = active ? bySlug.get(active) : undefined;

  return (
    <div className={`relative overflow-hidden rounded-[22px] bg-[#eef2f1] ${className}`} data-testid="results-map">
      {/* MapLibre makes this box position: relative, so size it rather than pin it. */}
      <div ref={box} className="size-full" />
      {failed && (
        <p className="absolute inset-x-3 top-3 z-10 mx-auto w-fit rounded-full bg-white px-4 py-2 text-center text-body-sm text-ink-soft shadow-card">
          The street map couldn&apos;t load, but the pins and the list still work.
        </p>
      )}
      {slots.map(({ slug, el }) => {
        const pin = bySlug.get(slug);
        if (!pin) return null;
        const { star, text } = pinLabel(pin);
        const on = slug === active || slug === hovered;
        return createPortal(
          <button
            type="button"
            onClick={() => onPick(slug === active ? undefined : slug)}
            aria-label={`${pin.business.name}, ${star ? `rated ${text}` : text}`}
            aria-pressed={slug === active}
            className={`relative mb-1.5 flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-bold text-white shadow-[0_2px_8px_rgb(0_0_0/0.25)] transition ${
              on ? "scale-115 bg-brand-600" : "bg-ink hover:bg-brand-700"
            }`}
          >
            {star && <Star className="size-3.5 fill-current" aria-hidden />}
            {text}
            <span
              aria-hidden
              className={`absolute left-1/2 top-full size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ${on ? "bg-brand-600" : "bg-ink"}`}
            />
          </button>,
          el,
          slug,
        );
      })}

      {picked && (
        <div className={`absolute inset-x-3 ${raiseCard ? "bottom-20" : "bottom-8"} sm:left-auto sm:right-4 sm:w-80`}>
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
