# SFRIX Backend Package

This is the SFRIX backend foundation for a separate Supabase project.

## Included
- PostgreSQL schema for profiles, admins, networks, plans, wallets, orders, payment transactions, ledger and audit events.
- RLS enabled on all public tables.
- Customer-scoped read policies.
- Public read-only active catalogue.
- Edge Function foundations: catalogue, create-order, payment-webhook and supplier-purchase.
- Fail-closed payment and supplier endpoints. They do not pretend to deliver data or credit wallets.

## Before applying
1. Confirm the Supabase project belongs to the SFRIX organisation, not VYROX.
2. Keep the project URL and publishable/anon key for frontend configuration only.
3. Never put a service-role/secret key in frontend code, GitHub, or a public ZIP.
4. Apply `supabase/migrations/001_initial_schema.sql` in the SFRIX SQL Editor.
5. Deploy functions only after checking project ref and secrets.

## Important production gaps
This is not a live data vending service yet. Live operations require:
- A signed agreement with an authorised data supplier/aggregator.
- Supplier API documentation, credentials, callback verification and reconciliation.
- A payment provider account and documented webhook signature verification.
- Atomic, idempotent payment-to-ledger credit logic.
- Atomic order reservation/debit, supplier submission, status callbacks and safe refunds.
- Admin provisioning and security review.
- End-to-end tests in provider sandboxes and then controlled production tests.

Do not manually edit wallet balances. Wallet changes must be made by trusted server-side code after verified events.

## Deploying functions
Use the Supabase CLI from a trusted development environment:
- `supabase link --project-ref YOUR_SFRIX_PROJECT_REF`
- `supabase functions deploy catalogue`
- `supabase functions deploy create-order`
- `supabase functions deploy payment-webhook`
- `supabase functions deploy supplier-purchase`

Do not deploy until the project reference is confirmed.
