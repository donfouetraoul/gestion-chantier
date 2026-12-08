import { ICON_180 } from "@/lib/pwaIcons";

export const dynamic = "force-static";

export function GET() {
  return new Response(Buffer.from(ICON_180, "base64"), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
}
