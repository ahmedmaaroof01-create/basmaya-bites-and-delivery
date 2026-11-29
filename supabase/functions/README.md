# Supabase Edge Function

The deployed `city-food-api` function is version 12.

- Project ref: `lckumqvlxnvbatigoxww`
- Public routes: `health`, `delivery-areas`, `orders`, `track`, `respond-modification`.
- Admin routes require a valid Supabase Auth access token and a row in `public.city_food_admins`.
- The first owner bootstrap is restricted to the verified owner email and only while the admin table is empty.
- `verify_jwt=false` is intentional because guest checkout and tracking are public; the function performs explicit user authentication on every admin route.
- Service role credentials remain server-side in Supabase Function Secrets and are never included in this repository.

Do not remove the route-level authorization guard.
