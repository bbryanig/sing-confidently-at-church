import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hotmart-webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleHotmart } = await import("../../../lib/hotmart.server");
    return handleHotmart(request);
  } } },
});