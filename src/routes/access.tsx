import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/access")({
  head: () => ({
    meta: [
      { title: "Access Your App — Sing Confidently at Church" },
      {
        name: "description",
        content:
          "Access your Sing Confidently at Church practice app after your purchase is approved. Enter the email address used at checkout to continue.",
      },
      { property: "og:title", content: "Access Your App — Sing Confidently at Church" },
      {
        property: "og:description",
        content:
          "Access your Sing Confidently at Church practice app after your purchase is approved. Enter the email address used at checkout to continue.",
      },
    ],
  }),
  component: AccessPage,
});

function AccessPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError("");
    const res = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    if (res.ok) { window.location.href = "/app"; return; }
    setLoading(false);
    setError("We couldn't find an approved purchase for this email. Use the exact email you used at checkout, or wait a few minutes after payment confirmation and try again.");
  }
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0b0b0f", color: "#fff", fontFamily: "system-ui, sans-serif", padding: 20 }}>
      <form onSubmit={submit} style={{ width: "100%", maxWidth: 420, background: "#15151d", border: "1px solid #2a2a36", borderRadius: 16, padding: 28 }}>
        <p style={{ letterSpacing: 2, fontSize: 12, color: "#ff4d4d", fontWeight: 700 }}>DAILY SKILL LAB</p>
        <h1 style={{ fontSize: 26, margin: "8px 0" }}>Access your app</h1>
        <p style={{ color: "#c9c9d4", lineHeight: 1.5 }}>Enter the email you used to buy <strong>Sing Confidently at Church</strong>. Access is released only after your purchase is approved.</p>
        <label style={{ display: "block", marginTop: 18, fontSize: 14 }}>Purchase email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={{ width: "100%", marginTop: 8, padding: "12px 14px", borderRadius: 10, border: "1px solid #3a3a48", background: "#0b0b0f", color: "#fff", boxSizing: "border-box" }} />
        </label>
        {error && <p role="alert" style={{ color: "#ff8080", lineHeight: 1.5 }}>{error}</p>}
        <button disabled={loading} style={{ width: "100%", marginTop: 18, padding: 14, border: 0, borderRadius: 10, background: "#e11d2e", color: "#fff", fontWeight: 800, cursor: "pointer" }}>{loading ? "Checking..." : "Open my app"}</button>
      </form>
    </main>
  );
}
