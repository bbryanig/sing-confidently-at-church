import { createFileRoute } from "@tanstack/react-router";
import { PRODUCT_ID, grantAccess, hotmartTokenOk, normalizeEmail, revokeAccess } from "../../lib/access.server";

const GRANT = new Set(["PURCHASE_APPROVED", "PURCHASE_COMPLETE"]);
const REVOKE = new Set(["PURCHASE_REFUNDED", "PURCHASE_CANCELED", "PURCHASE_CANCELLED", "PURCHASE_CHARGEBACK", "PURCHASE_EXPIRED"]);

export const Route = createFileRoute("/api/hotmart-webhook")({
  server: { handlers: { POST: async ({ request }: { request: Request }) => {
    if (!hotmartTokenOk(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
    const body: any = await request.json().catch(() => null);
    if (!body) return Response.json({ error: "invalid_payload" }, { status: 400 });
    const event = String(body.event ?? "").toUpperCase();
    const productId = String(body.data?.product?.id ?? "");
    const email = normalizeEmail(body.data?.buyer?.email);
    if (productId !== PRODUCT_ID) return Response.json({ ok: true, ignored: "other_product" });
    if (!email) return Response.json({ error: "missing_buyer_email" }, { status: 400 });
    if (GRANT.has(event)) return Response.json({ ok: await grantAccess(email) });
    if (REVOKE.has(event)) return Response.json({ ok: await revokeAccess(email) });
    return Response.json({ ok: true, ignored: event });
  } } },
});
