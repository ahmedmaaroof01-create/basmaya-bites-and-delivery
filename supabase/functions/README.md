# Supabase Edge Function

- Function slug: `city-food-api` (kept stable for existing frontend routing).
- Project ref: `lckumqvlxnvbatigoxww` (Supabase project ATHAR; app tables are isolated with the `city_food_` prefix).
- Deployed version: **17**.
- Public routes: health, delivery areas, guest order creation, public tracking and modification responses.
- Admin routes require a valid Supabase Auth access token and a row in `public.city_food_admins`.
- First owner bootstrap is restricted to the verified owner email and only while the admin table is empty.
- `verify_jwt=false` is intentional because guest checkout and tracking are public; the function performs explicit user authentication on every admin route.
- Bearer token parsing uses the standard whitespace separator; response caching is disabled with `Cache-Control: no-store`.
- Service-role credentials remain server-side in Supabase Function Secrets and are never included in this repository.

## Security and deployment notes

- Do not remove the route-level authorization guard.
- Do not add the service-role key to `.env.local`, Vercel client variables, or source control.
- The current database has no admin row yet. The owner must complete the email OTP bootstrap before protected admin routes can be used.
- Public menu views `categories` and `products` now use `security_invoker = true` so the underlying RLS policies remain effective.
\n- Daily order/revenue metrics use the Baghdad timezone (`Asia/Baghdad`), not UTC.\n
- Temporary admin access expires automatically at `2026-11-30T23:59:59Z`.
