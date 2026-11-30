-- Prevent concurrent confirmed reservations from occupying the same table/time.
create extension if not exists btree_gist;
alter table public.city_food_reservations
  add constraint city_food_reservations_no_table_overlap
  exclude using gist (
    table_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (table_id is not null and status in ('confirmed','checked_in'));
