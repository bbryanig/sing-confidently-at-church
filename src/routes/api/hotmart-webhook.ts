import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/hotmart-webhook")({
  server: { handlers: { POST: async ({ request }: { request: Request }) => {
    const { handleHotmart } = await import("../../lib/hotmart.server");
    return handleHotmart(request);
  } } },
});
