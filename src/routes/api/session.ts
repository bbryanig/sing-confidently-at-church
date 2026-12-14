import { createFileRoute } from "@tanstack/react-router";
import { hasAccess, sessionEmail } from "../../lib/access.server";

export const Route = createFileRoute("/api/session")({
  server: { handlers: { GET: async ({ request }: { request: Request }) => {
    const email = await sessionEmail(request);
    if (!email || !(await hasAccess(email))) return Response.json({ error: "unauthorized" }, { status: 401 });
    return Response.json({ ok: true });
  } } },
});
