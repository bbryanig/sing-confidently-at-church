# Access gate setup (required before launch)

- `/access` asks for the purchase email. `/app` and `/api/app-content` deliver
  nothing without a session issued after that email is found in
  `authorized_access`. The app HTML is no longer in `public/`.
- Enable Lovable Cloud (database) for THIS project only and apply
  `supabase/migrations/20261213000000_authorized_access.sql`.
- Set server secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `ACCESS_SESSION_SECRET` (long random), `HOTMART_HOTTOK` (from Hotmart webhook).
- In Hotmart, add a webhook ONLY for product 9249955 pointing to
  `https://sing-confidently-church.lovable.app/api/hotmart-webhook`
  with events: purchase approved, purchase complete, refunded, canceled,
  chargeback. Approved/complete grants the buyer email; refund/cancel revokes.
- Hotmart approved-sale/delivery URL: `https://sing-confidently-church.lovable.app/access`
- Test: send Hotmart test approved event, then enter that buyer email at
  `/access`; a random email must be rejected and `/app` must redirect to
  `/access` when logged out.
