import { createFileRoute } from "@tanstack/react-router";
import { hasAccess, normalizeEmail, sessionCookie } from "../../lib/access.server";

export const Route = createFileRoute("/api/access")({
  server: { handlers: { POST: async ({ request }: { request: Request }) => {
    const body = await request.json().catch(() => ({}));
    const email = normalizeEmail((body as any)?.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });
    if (!(await hasAccess(email))) return Response.json({ error: "no_approved_purchase" }, { status: 403 });
    const cookie = await sessionCookie(email);
    if (!cookie) return Response.json({ error: "not_configured" }, { status: 503 });
    return Response.json({ ok: true }, { headers: { "Set-Cookie": cookie } });
  } } },
});
