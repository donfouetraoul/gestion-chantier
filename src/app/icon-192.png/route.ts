import { ICON_192 } from "@/lib/pwaIcons";

export const dynamic = "force-static";

export function GET() {
  return new Response(Buffer.from(ICON_192, "base64"), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
}
