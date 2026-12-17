# SFRIX Backend Foundation

This repository contains an initial Supabase backend scaffold for SFRIX, a Nigerian connectivity/data vending business.

## Added
- `supabase/migrations/001_initial_schema.sql`: core profile, admin, network, plan, wallet, order, payment, ledger and audit tables; RLS and limited customer read policies.
- `supabase/config.toml`: Edge Function JWT configuration.
- `supabase/functions/_shared/http.ts`: shared HTTP/CORS response helpers.
- `supabase/functions/catalogue/index.ts`: active data-plan catalogue endpoint.
- `supabase/functions/create-order/index.ts`: intentionally fail-closed placeholder.
- `supabase/functions/payment-webhook/index.ts`: intentionally fail-closed placeholder.
- `supabase/functions/supplier-purchase/index.ts`: intentionally fail-closed placeholder.

## Important: not production-ready
This scaffold does not yet process real payments, credit wallets, or deliver mobile data. The order, payment webhook and supplier purchase endpoints deliberately return 503 until their safety-critical logic is implemented.

Before deployment:
1. Confirm this is the dedicated SFRIX Supabase project, not VYROX.
2. Review and test the SQL migration in a staging project first.
3. Confirm the project reference before linking the Supabase CLI.
4. Set only required server secrets in Supabase function secrets; never commit secret/service-role keys or put them in frontend code.
5. Obtain an authorised supplier agreement and API documentation.
6. Configure Paystack account credentials and implement webhook signature verification, server-side transaction verification, amount/currency/order matching and idempotency.
7. Implement atomic order/wallet/ledger processing, supplier callbacks, reconciliation and safe refunds.
8. Test authentication, RLS, abuse limits, duplicate events and failure paths before production.

## Deploy (after review)
```sh
supabase link --project-ref YOUR_SFRIX_PROJECT_REF
supabase db push
supabase functions deploy catalogue
supabase functions deploy create-order
supabase functions deploy payment-webhook
supabase functions deploy supplier-purchase
```

Do not run deployment commands until the SFRIX project reference and migration have been verified.
