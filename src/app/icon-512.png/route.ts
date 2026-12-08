import { ICON_512 } from "@/lib/pwaIcons";

export const dynamic = "force-static";

export function GET() {
  return new Response(Buffer.from(ICON_512, "base64"), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
}
