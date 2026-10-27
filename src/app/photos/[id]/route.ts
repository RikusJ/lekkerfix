import { connection, type NextRequest } from "next/server";
import { isUuid } from "@/lib/server/jobs";
import { photoImage } from "@/lib/server/photos";
import { isSupabaseConfigured } from "@/lib/supabase/env";

// A business's photo (logo, cover or work photo) as an image. A photo never
// changes once added: a new one gets a new id, so browsers and the app keep
// it for a year.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const missing = new Response("We can't find this photo.", { status: 404, headers: { "Cache-Control": "no-store" } });
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUuid(id)) return missing;
  try {
    const image = await photoImage(id);
    if (!image) return missing;
    return new Response(new Uint8Array(image.bytes), {
      headers: {
        "Content-Type": image.type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return new Response("We couldn't load this photo.", { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
