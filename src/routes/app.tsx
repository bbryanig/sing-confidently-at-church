import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/app")({ component: AppPage });

function AppPage() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    fetch("/api/session").then((r) => { if (r.ok) setOk(true); else window.location.replace("/access"); }).catch(() => window.location.replace("/access"));
  }, []);
  if (!ok) return null;
  return <iframe src="/api/app-content" title="Sing Confidently at Church App" style={{ border: 0, width: "100%", height: "100dvh", display: "block" }} />;
}
