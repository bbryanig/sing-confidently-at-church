import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: () => (
    <iframe
      src="/sales.html"
      title="Sing Confidently at Church"
      style={{ border: 0, width: "100%", height: "100dvh", display: "block" }}
    />
  ),
});
