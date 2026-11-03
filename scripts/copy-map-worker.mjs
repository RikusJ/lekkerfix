// The street map (MapLibre) draws its tiles in a web worker, a separate
// script that bundlers can't find on their own. Copy it into public/ so
// the site serves it at /maplibre-gl-worker.mjs. Runs before `npm run dev`
// and `npm run build` (also on Vercel); the copy isn't committed.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "public"), { recursive: true });
copyFileSync(
  join(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"),
  join(root, "public/maplibre-gl-worker.mjs"),
);
