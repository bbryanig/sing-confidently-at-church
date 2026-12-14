import { createFileRoute } from "@tanstack/react-router";

// Sales page rebuilt on Bryan's model structure (public/sales.html already
// contains the central mockup, bonus photos and tracking). Plain iframe only,
// no injection, so nothing is duplicated.
export const Route = createFileRoute("/")({
  component: function SalesPage() {
    return (
      <iframe
        src="/sales.html"
        title="Sing Confidently at Church"
        style={{ border: 0, width: "100%", height: "100dvh", display: "block" }}
      />
    );
  },
});
