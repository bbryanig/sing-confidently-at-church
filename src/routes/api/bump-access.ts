import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/bump-access")({
  server: { handlers: { GET: async ({ request }) => {
    const { bumpAccess } = await import("../../lib/order-bumps.server");
    return bumpAccess(request);
  } } },
});