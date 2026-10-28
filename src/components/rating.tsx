import { Star } from "lucide-react";
import type { Rating } from "@/lib/types";

// Stars as a picture, with the number in words for screen readers.
export function Stars({ value, className = "size-5" }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${className} ${n <= full ? "fill-amber-500 text-amber-600" : "fill-none text-control"}`}
          strokeWidth={2}
          aria-hidden
        />
      ))}
    </span>
  );
}

// "★ 4.9 (38 reviews)", or "New on LekkerFix" before the first review.
export function RatingLine({ rating, className = "" }: { rating: Rating | null; className?: string }) {
  if (!rating) return <span className={`text-ink-soft ${className}`}>New on LekkerFix</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Star className="size-5 shrink-0 fill-amber-500 text-amber-600" aria-hidden />
      <span className="font-bold text-ink">{rating.average.toFixed(1)}</span>
      <span className="text-ink-soft">
        ({rating.count} {rating.count === 1 ? "review" : "reviews"})
      </span>
    </span>
  );
}
