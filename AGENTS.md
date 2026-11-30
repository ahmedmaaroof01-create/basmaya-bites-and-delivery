<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Production catalog, categories, delivery configuration, orders, order items, tracking, notifications and admin operations use the existing Supabase ATHAR project in the `city_food_*` namespace.
- Browser storage is reserved for the cart and the customer's private tracking token; never store orders or catalog as the source of truth in localStorage.
- Supabase Service Role credentials must remain in Edge Function secrets. Browser code may use only the public publishable/anon key.
- All privileged operations must pass the server-side Supabase Auth check and `city_food_admins` membership check in `city-food-api`.
- Do not modify or delete ATHAR tables outside the `city_food_*` namespace.
- Preserve existing restaurant orders and catalog records. Any destructive database migration requires explicit review and a backup plan.
- Price validation and order totals are calculated again on the server from the current catalog; never trust client-submitted prices.
- Keep `trial_mode` enabled until the owner completes OTP bootstrap, confirms the support phone and passes end-to-end order/admin/tracking checks.
- Keep Lovable project metadata and its Vite integration until the hosting/editor workflow is intentionally replaced.
- PWA metadata and icons live in `public/manifest.webmanifest` and `public/*icon*.png`; validate all referenced files when changing them.

## Implementation conventions
- Keep the existing city-food-api boundary for restaurant operations; require verified Supabase identity and city_food_admins membership with no time-based bypass. This preserves private orders.
- Use the Supabase SDK session for refreshable admin access; a cached bearer is only a legacy fallback, never proof of authorization. This avoids repeated OTP prompts.
- Keep React Bits word-level effects in a browser-safe component with motion reduction and SSR-visible text. This preserves Arabic shaping and accessible rendering.
