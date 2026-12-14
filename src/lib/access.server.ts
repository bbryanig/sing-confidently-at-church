// Server-only access control. Never import this file from client components.
// Access is granted only to emails recorded from an approved Hotmart purchase
// (see /api/hotmart-webhook). Everything fails closed when unconfigured.

export const PRODUCT_ID = "9249955"; // Sing Confidently at Church (Hotmart)
const COOKIE = "sc_access";

function env(name: string): string | undefined {
  const v = (globalThis as any).process?.env?.[name];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function supabaseConfig() {
  const url = env("SUPABASE_URL") ?? env("VITE_SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

async function rest(path: string, init: RequestInit): Promise<Response | null> {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  return fetch(`${cfg.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: cfg.key,
      ...(!cfg.key.startsWith("sb_secret_") ? { Authorization: `Bearer ${cfg.key}` } : {}),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  }).catch(() => null);
}

export async function grantAccess(email: string, productId: string = PRODUCT_ID): Promise<boolean> {
  const res = await rest("authorized_access?on_conflict=email,product_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ email, product_id: productId, updated_at: new Date().toISOString() }),
  });
  return !!res && res.ok;
}

export async function revokeAccess(email: string, productId: string = PRODUCT_ID): Promise<boolean> {
  const res = await rest(`authorized_access?email=eq.${encodeURIComponent(email)}&product_id=eq.${encodeURIComponent(productId)}`, { method: "DELETE" });
  return !!res && res.ok;
}

export async function hasAccess(email: string, productId: string = PRODUCT_ID): Promise<boolean> {
  const res = await rest(
    `authorized_access?email=eq.${encodeURIComponent(email)}&product_id=eq.${encodeURIComponent(productId)}&select=email`,
    { method: "GET" },
  );
  if (!res || !res.ok) return false;
  const rows = (await res.json().catch(() => [])) as unknown[];
  return Array.isArray(rows) && rows.length > 0;
}

async function hmac(data: string): Promise<string | null> {
  const secret = env("ACCESS_SESSION_SECRET");
  if (!secret) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sessionCookie(email: string): Promise<string | null> {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365;
  const payload = `${email}.${exp}`;
  const sig = await hmac(payload);
  if (!sig) return null;
  const value = btoa(payload).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `${COOKIE}=${value}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`;
}

export async function sessionEmail(request: Request): Promise<string | null> {
  const raw = request.headers.get("cookie") ?? "";
  const match = raw.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  if (!match) return null;
  const [encoded, sig] = match.slice(COOKIE.length + 1).split(".");
  if (!encoded || !sig) return null;
  let payload: string;
  try {
    payload = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    return null;
  }
  const expected = await hmac(payload);
  if (!expected || expected !== sig) return null;
  const idx = payload.lastIndexOf(".");
  const email = payload.slice(0, idx);
  const exp = Number(payload.slice(idx + 1));
  if (!email || !Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;
  return email;
}

export function hotmartTokenOk(request: Request): boolean {
  const expected = env("HOTMART_HOTTOK");
  if (!expected) return false;
  return request.headers.get("x-hotmart-hottok") === expected;
}
