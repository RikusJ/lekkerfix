import { Star } from "lucide-react";

export function Stars({ rating, size = "size-4" }: { rating: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${size} ${i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "fill-line text-line"}`}
        />
      ))}
    </span>
  );
}

export function RatingLine({ rating, count }: { rating: number; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Star className="size-4 fill-amber-400 text-amber-400" />
      <span className="font-semibold">{rating.toFixed(1)}</span>
      <span className="text-ink-soft">({count} reviews)</span>
    </span>
  );
}
