-- Consolidate reservation read policies, index foreign keys and relocate btree_gist.
alter extension btree_gist set schema extensions;
create index if not exists city_food_reservation_events_actor_idx on public.city_food_reservation_events(actor_user_id);
create index if not exists city_food_reservation_items_product_idx on public.city_food_reservation_items(product_id);
create index if not exists city_food_reservations_checked_in_by_idx on public.city_food_reservations(checked_in_by);
drop policy if exists "Customers read own reservations" on public.city_food_reservations;
drop policy if exists "Admins read all reservations" on public.city_food_reservations;
create policy "Customers and admins read authorized reservations" on public.city_food_reservations for select to authenticated
using ((select auth.uid()) = customer_id or exists (select 1 from public.city_food_admins a where a.user_id = (select auth.uid())));
drop policy if exists "Customers read own reservation items" on public.city_food_reservation_items;
drop policy if exists "Admins read reservation items" on public.city_food_reservation_items;
create policy "Customers and admins read authorized reservation items" on public.city_food_reservation_items for select to authenticated
using (exists (select 1 from public.city_food_reservations r where r.id = reservation_id and r.customer_id = (select auth.uid())) or exists (select 1 from public.city_food_admins a where a.user_id = (select auth.uid())));
drop policy if exists "Customers read own reservation events" on public.city_food_reservation_events;
drop policy if exists "Admins read reservation events" on public.city_food_reservation_events;
create policy "Customers and admins read authorized reservation events" on public.city_food_reservation_events for select to authenticated
using (exists (select 1 from public.city_food_reservations r where r.id = reservation_id and r.customer_id = (select auth.uid())) or exists (select 1 from public.city_food_admins a where a.user_id = (select auth.uid())));
