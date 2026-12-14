# Access gate setup (required before launch)

## Main app and purchase records

- Work only in this Sing Confidently Church project and its connected Lovable Cloud.
- `/access` continues to ask for the purchase email. `/app`, `/api/session`, and
  `/api/app-content` require the signed purchase session and an approved purchase
  of main product **9249955**. A bump alone does not unlock the main app.
- `public.authorized_access` uses the composite primary key **(email, product_id)**.
  Multiple approved products for one email coexist. RLS remains enabled, with no
  public policies; only trusted server code reads or changes purchase records.
- The initial migration creates the table; the later Cloud migration changes its
  primary key without deleting existing purchases. Do not reapply the original
  email-only primary key or configure upserts on email alone.
- Lovable Cloud manages `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for server
  use. Keep generated connection files intact. `ACCESS_SESSION_SECRET` signs the
  existing purchase session; `HOTMART_HOTTOK` must match Hotmart's webhook token.
  Never place these secrets in client HTML, a `VITE_` variable, source control, or chat.

## Three order-bump product IDs (pending)

Each bump needs its **own real Hotmart product ID**, not a checkout code, offer code,
transaction ID, or the main product ID:

| Extra | Server secret / environment variable |
| --- | --- |
| Worship Without Fear | `HOTMART_BUMP_WORSHIP_WITHOUT_FEAR_PRODUCT_ID` |
| Your Voice in One Lesson | `HOTMART_BUMP_VOICE_LESSON_PRODUCT_ID` |
| Worship Preparation Checklist | `HOTMART_BUMP_WORSHIP_CHECKLIST_PRODUCT_ID` |

In your Hotmart account, open the product associated with each configured order
bump and locate its numeric product ID in the product details. You can also confirm
it from that product's webhook event: **`data.product.id`**. Check the product name
against the relevant bump before copying the ID. Use the buyer's email from
`data.buyer.email`, not a seller, affiliate, or payer field from another format.

Enter these values in **this project's Project Settings → Secrets**. They are
server-only values. Until the real values are available, leave them absent/empty;
the code treats that as unconfigured and grants nobody access to that bump. No IDs
are prefilled. Invalid IDs, duplicate bump IDs, or an ID equal to the main product
also fail closed. Publish after configuring values so the published app receives
both the latest code and configuration. Never invent an ID to make a card open.

## Hotmart webhook configuration

Use the external-caller endpoint:

`https://sing-confidently-church.lovable.app/api/public/hotmart-webhook`

The original `/api/hotmart-webhook` URL remains supported by the same handler for
existing configurations. Prefer `/api/public/hotmart-webhook` for new/updated
configurations so a published-site visibility gate does not block Hotmart calls.

- Configure Hotmart to send events for **the main product and all three actual
  order-bump products** to this endpoint. If product selection requires separate
  webhook configurations, point each to the same endpoint with the matching token.
- Select purchase approved/complete, refunded, canceled, and chargeback events.
  The handler also accepts expired and the alternative canceled spelling.
- Set `HOTMART_HOTTOK` to the token from your Hotmart webhook configuration; Hotmart
  sends it in `x-hotmart-hottok`. Without the token, the handler rejects requests.
- `PURCHASE_APPROVED` / `PURCHASE_COMPLETE` upserts exactly `(buyer email, event
  product ID)`. Repeated delivery does not duplicate the record.
- Refund/cancel/chargeback/expiry deletes only that email's **event product**.
  Refunding one bump preserves the other bumps and the main purchase.
- Unknown or unconfigured products are ignored. Failed record changes return 503,
  not a false successful acknowledgement, so a delivery can be retried.
- Main-product delivery URL remains
  `https://sing-confidently-church.lovable.app/access`.

## Separate protected content deliveries

- `/api/bumps/worship-without-fear`
- `/api/bumps/voice-lesson`
- `/api/bumps/worship-checklist`

Each GET validates the signed session, checks the main purchase again, resolves the
configured bump ID, and checks that email's approved purchase for that exact ID.
No valid main session returns 401; no matching bump purchase/configuration returns
403 with no lesson body. Every request rechecks rights, including after refunds.
Responses are private/no-store. `/api/bump-access` returns only access flags, not
content or buyer information. The main HTML contains titles and locked notices,
never the three lessons; lessons are in server-only modules, not public files.

The app opens a lesson only through its individual protected endpoint. Hiding or
editing a card, calling an endpoint directly, or editing device state cannot grant
access. Closing/reopening requests the lesson again; refreshing purchase status
clears existing delivered lesson content. Content already read cannot be made
unread, but a later request is denied once its purchase is revoked.

The checklist saves only checked item IDs/booleans on the device, under an
account-scoped key returned after authorization. It does not save the paid HTML
or sync across devices. Clearing browser storage clears progress. The reset action
asks for confirmation; unavailable device storage is reported visibly.

## Test each product independently before launch

1. Configure the real IDs and token, publish, and use Hotmart test deliveries or
   known approved test purchases. Verify each event has the correct product ID and
   buyer email. A synthetic event is a test of wiring, not evidence of a real sale.
2. With an email with **no main purchase**, `/access` must reject it. A direct GET
   to any content endpoint without a valid purchase session must return 401.
3. With a **main-only buyer**, sign in through `/access`. All three cards must be
   locked, with title and notice only. Direct content requests using that session
   must return 403, without lesson headings, paragraphs, or checkbox content.
4. Approve only Worship Without Fear for that same email. Check the existing main
   record is preserved. Refresh purchases: only that card opens; its endpoint returns
   the full lesson, while the other two still return 403. Repeat separately for
   each other bump with main-only test accounts.
5. With the checklist purchase, mark items before/during/after worship. Close and
   reopen, then reload: marks persist on the same device. Reset and confirm: marks
   clear. Another account/device must not reuse those marks.
6. Refund/cancel/chargeback one bump. Refresh purchases and request that content
   again: 403. Verify main app and any other purchased bumps still work. Refund the
   main product: all content endpoints and the main session become unauthorized.
7. Leave a bump ID absent or empty and attempt an event for it: it must not grant
   that bump. Test an invalid token: 401 and no record changes. Test repeated approved
   events: exactly one email/product record. Unrelated products must be ignored.
8. Inspect `/api/app-content` for a main-only buyer and browser-served source/assets:
   none of the paid lesson paragraphs can be present. Only locked-card titles are
   allowed. Sales page and checkout URLs remain unchanged by this work.

Real Hotmart end-to-end delivery and successful live purchaser access remain pending
until the three IDs and webhook token/configuration are supplied.
