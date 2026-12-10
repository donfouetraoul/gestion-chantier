import { SW_SOURCE } from "@/lib/serviceWorker";

export const dynamic = "force-static";

export function GET() {
  return new Response(SW_SOURCE, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache" } });
}
