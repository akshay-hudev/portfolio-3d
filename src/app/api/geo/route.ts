// The visitor's country (ISO code) from Vercel's edge headers. The realtime
// server uses it for the flag beside their name in chat and the online list.
export function GET(request: Request) {
  const raw = request.headers.get("x-vercel-ip-country")?.toUpperCase() ?? "";
  const country = /^[A-Z]{2}$/.test(raw) ? raw : null;
  return Response.json({ country }, { headers: { "Cache-Control": "private, no-store" } });
}
