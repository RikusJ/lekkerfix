/* eslint-disable @next/next/no-img-element -- photos come from /photos/<id>, already sized */
import { Camera } from "lucide-react";
import type { Business } from "@/lib/types";
import { Avatar } from "./avatar";

// The pictures at the top of a business's card: its cover (or first work
// photo) large, and two more beside it. Without photos, its logo or
// initials on a warm band, so every card keeps the same shape.
export function PhotoStrip({
  business,
  className = "h-36 sm:h-40",
}: {
  business: Pick<Business, "name" | "color" | "logo" | "cover" | "photos">;
  className?: string;
}) {
  const pictures = [business.cover, ...business.photos].filter((p): p is string => Boolean(p)).slice(0, 3);
  if (!pictures.length) {
    return (
      <div className={`flex items-center justify-center gap-3 bg-sand text-ink-soft ${className}`}>
        <Avatar name={business.name} color={business.color} logo={business.logo} size="size-16 text-xl" />
        <span className="inline-flex items-center gap-1.5 text-body-sm">
          <Camera className="size-5" aria-hidden /> No photos yet
        </span>
      </div>
    );
  }
  return (
    <div className={`grid gap-1 bg-sand ${pictures.length > 1 ? "grid-cols-[2fr_1fr]" : "grid-cols-1"} ${className}`}>
      <img src={pictures[0]} alt={`Photo from ${business.name}`} className="size-full object-cover" loading="lazy" />
      {pictures.length > 1 && (
        <div className={`grid min-h-0 gap-1 ${pictures.length > 2 ? "grid-rows-2" : "grid-rows-1"}`}>
          {pictures.slice(1).map((src, i) => (
            <img key={src} src={src} alt={`Photo ${i + 2} from ${business.name}`} className="size-full min-h-0 object-cover" loading="lazy" />
          ))}
        </div>
      )}
    </div>
  );
}
