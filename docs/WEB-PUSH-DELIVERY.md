# Web Push delivery

This feature is implemented in the repository but remains disabled until the operator deliberately configures it.

## Runtime secrets

Configure these Supabase Edge Function secrets before expecting delivery:

- `WEB_PUSH_VAPID_PUBLIC_KEY`: VAPID public key; also expose the same value to the frontend as `VITE_WEB_PUSH_PUBLIC_KEY`.
- `WEB_PUSH_VAPID_PRIVATE_KEY`: VAPID private key. Keep server-side only.
- `WEB_PUSH_VAPID_SUBJECT`: a real contact URI such as `mailto:operations@your-domain`; do not use a placeholder.
- Existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are used by the Edge Functions.

Never put the private VAPID key or service-role key in frontend environment variables.

## Event flow

- New order: `city-food-api` writes the existing in-app notification, then dispatches `order_placed` to admin subscriptions.
- Admin status change: `city-food-api` writes the existing status event and in-app notification, then dispatches the status event to the authenticated customer's subscriptions when the order has a `customer_id`.
- `push-dispatch` accepts only requests authenticated with the service-role key, checks the existing `notification_preferences`, sends privacy-minimal payloads, and removes expired subscriptions after provider 404/410 responses.
- Push payloads contain no customer name, phone number, or delivery address.

## Activation checklist

1. Apply `20261130093000_city_food_push_subscriptions.sql` to the intended Supabase project after reviewing it.
2. Generate a VAPID key pair and set the three server-side secrets above.
3. Set `VITE_WEB_PUSH_PUBLIC_KEY` to the matching public key in the frontend build environment.
4. Deploy the two Edge Functions and the updated `city-food-api` function.
5. Add the customer/admin UI control that calls `enableOrderPushNotifications` and `disableOrderPushNotifications`.
6. Verify on a real HTTPS browser/device: subscribe, new-order admin alert, customer status alert, unsubscribe, and expired endpoint cleanup.

Until steps 1-4 are completed, dispatch deliberately returns `vapid_not_configured` or cannot find the subscription table; order creation/status updates do not fail because dispatch is best-effort.

## Current limitations

- Guest orders have no authenticated customer identity, so customer push is unavailable for those orders.
- The current customer subscription helper requires an authenticated Supabase session.
- Trusted admin device pairing is not part of this change; existing admin email OTP and server-side admin membership checks remain in force.
- No production database migration, secret configuration, or function deployment is performed by this repository change.
