import { z } from "zod";
import { grantAccess, hotmartTokenOk, normalizeEmail, revokeAccess } from "./access.server";
import { acceptedProductId } from "./order-bumps.server";

const payload = z.object({
  event: z.string(),
  data: z.object({
    product: z.object({ id: z.union([z.string(), z.number()]) }),
    buyer: z.object({ email: z.string() }).optional(),
  }),
});
const GRANT = new Set(["PURCHASE_APPROVED", "PURCHASE_COMPLETE"]);
const REVOKE = new Set(["PURCHASE_REFUNDED", "PURCHASE_CANCELED", "PURCHASE_CANCELLED", "PURCHASE_CHARGEBACK", "PURCHASE_EXPIRED"]);

export async function handleHotmart(request: Request): Promise<Response> {
  if (!hotmartTokenOk(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_payload" }, { status: 400 });
  const productId = String(parsed.data.data.product.id);
  if (!acceptedProductId(productId)) return Response.json({ ok: true, ignored: "other_product" });
  const email = normalizeEmail(parsed.data.data.buyer?.email);
  if (!email) return Response.json({ error: "missing_buyer_email" }, { status: 400 });
  const event = parsed.data.event.toUpperCase();
  let ok: boolean;
  if (GRANT.has(event)) ok = await grantAccess(email, productId);
  else if (REVOKE.has(event)) ok = await revokeAccess(email, productId);
  else return Response.json({ ok: true, ignored: event });
  // Do not acknowledge a failed write as success: Hotmart must be able to retry.
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}