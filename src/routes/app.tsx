import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/app")({
  component: () => (
    <iframe
      src="/app.html"
      title="Sing Confidently at Church App"
      style={{ border: 0, width: "100%", height: "100dvh", display: "block" }}
    />
  ),
});
