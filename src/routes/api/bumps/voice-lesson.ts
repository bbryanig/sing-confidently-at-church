import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/bumps/voice-lesson")({
  server: { handlers: { GET: async ({ request }) => {
    const { serveBump } = await import("../../../lib/order-bumps.server");
    return serveBump(request, "voice-lesson");
  } } },
});