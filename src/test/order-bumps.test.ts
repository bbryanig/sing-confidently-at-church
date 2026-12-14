import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { grantAccess, hasAccess, PRODUCT_ID, revokeAccess, sessionCookie } from "../lib/access.server";
import { acceptedProductId, BUMP_ENV, bumpAccess, bumpProductId, serveBump, type Bump } from "../lib/order-bumps.server";
import { handleHotmart } from "../lib/hotmart.server";

const email = "buyer@example.test";
const bumps = Object.keys(BUMP_ENV) as Bump[];
// Explicitly synthetic fixtures; never configure these IDs in the real app.
const ids: Record<Bump, string> = { "worship-without-fear": "10001", "voice-lesson": "10002", "worship-checklist": "10003" };
let records: { email: string; product_id: string }[];
let calls: { url: URL; init?: RequestInit }[];

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubEnv("SUPABASE_URL", "https://cloud.example.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test_fixture_only");
  vi.stubEnv("ACCESS_SESSION_SECRET", "test-fixture-not-a-real-session-secret-1234567890");
  vi.stubEnv("HOTMART_HOTTOK", "test-fixture-token");
  bumps.forEach(bump => vi.stubEnv(BUMP_ENV[bump], ids[bump]));
  records = [{ email, product_id: PRODUCT_ID }]; calls = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input); calls.push({ url, ...(init ? { init } : {}) });
    const match = (row: { email: string; product_id: string }) =>
      row.email === url.searchParams.get("email")?.slice(3) && row.product_id === url.searchParams.get("product_id")?.slice(3);
    if (init?.method === "POST") {
      const row = JSON.parse(String(init.body));
      if (!records.some(item => item.email === row.email && item.product_id === row.product_id)) records.push(row);
      return new Response(null, { status: 201 });
    }
    if (init?.method === "DELETE") { records = records.filter(row => !match(row)); return new Response(null, { status: 204 }); }
    return Response.json(records.filter(match).map(row => ({ email: row.email })));
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
async function signedRequest(path = "/api/bumps/worship-without-fear", account = email) {
  const cookie = await sessionCookie(account);
  if (!cookie) throw new Error("Fixture cookie missing");
  return new Request(`https://app.example.test${path}`, { headers: { cookie: cookie.split(";")[0] ?? "" } });
}
function event(product_id: string, event = "PURCHASE_APPROVED", token = "test-fixture-token") {
  return new Request("https://app.example.test/api/public/hotmart-webhook", {
    method: "POST", headers: { "x-hotmart-hottok": token, "Content-Type": "application/json" },
    body: JSON.stringify({ event, data: { product: { id: product_id }, buyer: { email: " BUYER@EXAMPLE.TEST " } } }),
  });
}

describe("Individual purchase gates", () => {
  it.each(bumps)("%s: no session returns no content", async bump => {
    const response = await serveBump(new Request("https://app.example.test"), bump);
    expect(response.status).toBe(401); expect(await response.json()).toEqual({ error: "unauthorized" }); expect(calls).toHaveLength(0);
  });
  it.each(bumps)("%s: main-only buyer is blocked", async bump => {
    const response = await serveBump(await signedRequest(), bump);
    expect(response.status).toBe(403); expect(await response.json()).toEqual({ error: "bump_locked" });
  });
  it.each(bumps)("%s: missing ID fails closed even with a stored purchase", async bump => {
    records.push({ email, product_id: ids[bump] }); vi.stubEnv(BUMP_ENV[bump], "");
    const response = await serveBump(await signedRequest(), bump);
    expect(response.status).toBe(403); expect(await response.json()).toEqual({ error: "bump_locked" });
    expect(acceptedProductId(ids[bump])).toBe(false);
  });
  it.each(bumps)("%s: only the exact purchaser receives the full lesson", async bump => {
    records.push({ email, product_id: ids[bump] });
    const response = await serveBump(await signedRequest(), bump);
    expect(response.status).toBe(200); expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json(); expect(body.html).toContain("<details");
    expect(body.html.split(/\s+/).length).toBeGreaterThan(1000);
    for (const other of bumps.filter(item => item !== bump)) {
      expect((await serveBump(await signedRequest(), other)).status).toBe(403);
    }
    records.push({ email: "other@example.test", product_id: PRODUCT_ID });
    expect((await serveBump(await signedRequest(undefined, "other@example.test"), bump)).status).toBe(403);
  });
  it("a bump purchase alone cannot access the main app or any lesson", async () => {
    records = [{ email, product_id: ids["voice-lesson"] }];
    expect(await hasAccess(email)).toBe(false);
    expect((await serveBump(await signedRequest(), "voice-lesson")).status).toBe(401);
  });
  it("revalidates a previously delivered lesson after refund", async () => {
    await grantAccess(email, ids["voice-lesson"]);
    expect((await serveBump(await signedRequest(), "voice-lesson")).status).toBe(200);
    await revokeAccess(email, ids["voice-lesson"]);
    const response = await serveBump(await signedRequest(), "voice-lesson");
    expect(response.status).toBe(403); expect(await response.json()).not.toHaveProperty("html"); expect(await hasAccess(email)).toBe(true);
  });
  it("rejects invalid and duplicate IDs and the main ID", () => {
    vi.stubEnv(BUMP_ENV["voice-lesson"], PRODUCT_ID); expect(bumpProductId("voice-lesson")).toBeNull();
    vi.stubEnv(BUMP_ENV["voice-lesson"], "not-an-id"); expect(bumpProductId("voice-lesson")).toBeNull();
    vi.stubEnv(BUMP_ENV["voice-lesson"], ids["worship-without-fear"]);
    expect(bumpProductId("voice-lesson")).toBeNull(); expect(bumpProductId("worship-without-fear")).toBeNull();
  });
  it("rejects a forged session", async () => {
    const cookie = await sessionCookie(email);
    const request = new Request("https://app.example.test", { headers: { cookie: `${cookie?.split(";")[0]}tampered` } });
    expect((await serveBump(request, "voice-lesson")).status).toBe(401);
  });
  it("metadata exposes only independently checked flags, not content or email", async () => {
    records.push({ email, product_id: ids["voice-lesson"] });
    const response = await bumpAccess(await signedRequest());
    expect(await response.json()).toEqual({ access: { "worship-without-fear": false, "voice-lesson": true, "worship-checklist": false } });
  });
  it("checklist storage keys are account-scoped and are delivered only after authorization", async () => {
    records.push({ email, product_id: ids["worship-checklist"] }, { email: "other@example.test", product_id: PRODUCT_ID }, { email: "other@example.test", product_id: ids["worship-checklist"] });
    const first = await (await serveBump(await signedRequest(), "worship-checklist")).json();
    const second = await (await serveBump(await signedRequest(undefined, "other@example.test"), "worship-checklist")).json();
    expect(first.checklistKey).not.toBe(second.checklistKey); expect(first.checklistKey).not.toContain(email);
    expect(first.html).toContain('data-check="before-arrive"'); expect(first.html).toContain('data-check="during-cues"'); expect(first.html).toContain('data-check="after-rest"');
  });
  it("database errors fail closed", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    expect((await serveBump(await signedRequest(), "voice-lesson")).status).toBe(401);
  });
});

describe("Hotmart product-scoped writes", () => {
  it.each(bumps)("approves %s independently, idempotently, preserving main purchase", async bump => {
    expect((await handleHotmart(event(ids[bump]))).status).toBe(200);
    expect((await handleHotmart(event(ids[bump]))).status).toBe(200);
    expect(records.filter(row => row.product_id === ids[bump])).toHaveLength(1); expect(await hasAccess(email)).toBe(true);
    expect(calls.filter(call => call.init?.method === "POST").every(call => call.url.searchParams.get("on_conflict") === "email,product_id")).toBe(true);
  });
  it.each(["PURCHASE_REFUNDED", "PURCHASE_CANCELED", "PURCHASE_CANCELLED", "PURCHASE_CHARGEBACK", "PURCHASE_EXPIRED"])("%s removes only the event product", async eventName => {
    bumps.forEach(bump => records.push({ email, product_id: ids[bump] }));
    expect((await handleHotmart(event(ids["voice-lesson"], eventName))).status).toBe(200);
    expect(await hasAccess(email, ids["voice-lesson"])).toBe(false);
    expect(await hasAccess(email)).toBe(true); expect(await hasAccess(email, ids["worship-checklist"])).toBe(true); expect(await hasAccess(email, ids["worship-without-fear"])).toBe(true);
  });
  it("accepts main-product events and ignores other products", async () => {
    expect((await handleHotmart(event(PRODUCT_ID, "PURCHASE_COMPLETE"))).status).toBe(200);
    expect(await (await handleHotmart(event("99999"))).json()).toEqual({ ok: true, ignored: "other_product" });
  });
  it("missing or invalid webhook token denies writes", async () => {
    expect((await handleHotmart(event(ids["voice-lesson"], undefined, "wrong"))).status).toBe(401);
    vi.stubEnv("HOTMART_HOTTOK", ""); expect((await handleHotmart(event(ids["voice-lesson"]))).status).toBe(401); expect(calls).toHaveLength(0);
  });
  it("failed writes return retryable 503, not successful delivery", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
    expect((await handleHotmart(event(ids["voice-lesson"]))).status).toBe(503);
  });
});

describe("Paid content separation", () => {
  it("main app HTML contains no lesson body or checklist items", async () => {
    const main = readFileSync("src/assets/app-content.html", "utf8");
    const lessons = [await import("../lib/bumps/worship-without-fear.server"), await import("../lib/bumps/voice-lesson.server"), await import("../lib/bumps/worship-checklist.server")];
    for (const lesson of lessons) {
      const paragraphs = Array.from(lesson.html.matchAll(/<p>([^<]{80,})/g), match => match[1]);
      expect(paragraphs.length).toBeGreaterThan(5);
      for (const paragraph of paragraphs) expect(main).not.toContain(paragraph);
    }
    expect(main).not.toContain('data-check="before-arrive"');
  });
});


describe("Device checklist rules", () => {
  function mountChecklist() {
    const main = readFileSync("src/assets/app-content.html", "utf8");
    const start = main.indexOf("function setupBumpChecklist(");
    const end = main.indexOf("async function openBump(", start);
    const setup = new Function(`${main.slice(start, end)}; return setupBumpChecklist;`)() as (element: HTMLElement, key: string) => void;
    document.body.innerHTML = '<div id="content"><p data-checklist-status></p><label><input type="checkbox" data-check="before-arrive">Before</label><label><input type="checkbox" data-check="during-cues">During</label><label><input type="checkbox" data-check="after-rest">After</label><button data-checklist-reset>Reset</button></div>';
    const content = document.getElementById("content");
    if (!content) throw new Error("Missing fixture content");
    return { setup, content };
  }
  it("saves checkbox changes on the device and restores them on reopening", () => {
    localStorage.clear();
    const first = mountChecklist(); first.setup(first.content, "fixture-account-a");
    const checkbox = first.content.querySelector<HTMLInputElement>('[data-check="before-arrive"]');
    if (!checkbox) throw new Error("Missing fixture checkbox");
    checkbox.checked = true; checkbox.dispatchEvent(new Event("change"));
    expect(JSON.parse(localStorage.getItem("fixture-account-a") ?? "{}")).toEqual({ "before-arrive": true });
    const second = mountChecklist(); second.setup(second.content, "fixture-account-a");
    expect(second.content.querySelector<HTMLInputElement>('[data-check="before-arrive"]')?.checked).toBe(true);
    const other = mountChecklist(); other.setup(other.content, "fixture-account-b");
    expect(other.content.querySelector<HTMLInputElement>('[data-check="before-arrive"]')?.checked).toBe(false);
  });
  it("resets marks only after confirmation", () => {
    localStorage.setItem("fixture-reset", JSON.stringify({ "before-arrive": true }));
    const { setup, content } = mountChecklist(); setup(content, "fixture-reset");
    const reset = content.querySelector<HTMLButtonElement>("[data-checklist-reset]");
    if (!reset) throw new Error("Missing reset fixture");
    const confirmation = vi.spyOn(window, "confirm").mockReturnValue(false);
    reset.click(); expect(content.querySelector<HTMLInputElement>("[data-check]")?.checked).toBe(true);
    confirmation.mockReturnValue(true); reset.click();
    expect(content.querySelector<HTMLInputElement>("[data-check]")?.checked).toBe(false);
    expect(JSON.parse(localStorage.getItem("fixture-reset") ?? "null")).toEqual({});
    confirmation.mockRestore();
  });
});
