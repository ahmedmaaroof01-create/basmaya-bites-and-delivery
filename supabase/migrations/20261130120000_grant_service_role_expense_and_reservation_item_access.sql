-- The Edge Function uses the service role to access protected admin data.
-- These two tables were missing grants, causing admin finance and reservations GET requests to fail.
grant select, insert, update, delete on table public.city_food_expenses to service_role;
grant select, insert, update, delete on table public.city_food_reservation_items to service_role;
