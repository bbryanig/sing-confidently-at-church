import { createFileRoute } from "@tanstack/react-router";
import { hasAccess, sessionEmail } from "../../lib/access.server";
// @ts-ignore - raw HTML served only after the access check below
import appHtml from "../../assets/app-content.html?raw";

export const Route = createFileRoute("/api/app-content")({
  server: { handlers: { GET: async ({ request }: { request: Request }) => {
    const email = await sessionEmail(request);
    if (!email || !(await hasAccess(email))) return new Response("Unauthorized. Go to /access and enter your purchase email.", { status: 401 });
    return new Response(appHtml as unknown as string, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
  } } },
});
