import { hasAccess, PRODUCT_ID, sessionEmail } from "./access.server";

export const BUMP_ENV = {
  "worship-without-fear": "HOTMART_BUMP_WORSHIP_WITHOUT_FEAR_PRODUCT_ID",
  "voice-lesson": "HOTMART_BUMP_VOICE_LESSON_PRODUCT_ID",
  "worship-checklist": "HOTMART_BUMP_WORSHIP_CHECKLIST_PRODUCT_ID",
} as const;
export type Bump = keyof typeof BUMP_ENV;

// Missing, malformed, duplicate or main-product IDs must never unlock an extra.
export function bumpProductId(bump: Bump): string | null {
  const ids = Object.values(BUMP_ENV).map(name => process.env[name]?.trim() ?? "");
  const id = process.env[BUMP_ENV[bump]]?.trim() ?? "";
  if (!/^\d+$/.test(id) || id === PRODUCT_ID || ids.filter(value => value === id).length !== 1) return null;
  return id;
}

export function acceptedProductId(id: string): boolean {
  return id === PRODUCT_ID || (Object.keys(BUMP_ENV) as Bump[]).some(bump => bumpProductId(bump) === id);
}

const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie" };

export async function bumpAccess(request: Request): Promise<Response> {
  const email = await sessionEmail(request);
  if (!email || !(await hasAccess(email))) return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const access: Record<string, boolean> = {};
  for (const bump of Object.keys(BUMP_ENV) as Bump[]) {
    const id = bumpProductId(bump);
    access[bump] = !!id && await hasAccess(email, id);
  }
  return Response.json({ access }, { headers });
}

export async function serveBump(request: Request, bump: Bump): Promise<Response> {
  const email = await sessionEmail(request);
  if (!email || !(await hasAccess(email))) return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const id = bumpProductId(bump);
  if (!id || !(await hasAccess(email, id))) return Response.json({ error: "bump_locked" }, { status: 403, headers });
  // These fixed editorial modules are server-only and loaded only after both checks.
  let html: string;
  switch (bump) {
    case "worship-without-fear": html = (await import("./bumps/worship-without-fear.server")).html; break;
    case "voice-lesson": html = (await import("./bumps/voice-lesson.server")).html; break;
    case "worship-checklist": html = (await import("./bumps/worship-checklist.server")).html; break;
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`sc-checklist:${email}`));
  const checklistKey = `sc-checklist-v1-${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
  return Response.json({ html, ...(bump === "worship-checklist" ? { checklistKey } : {}) }, { headers });
}