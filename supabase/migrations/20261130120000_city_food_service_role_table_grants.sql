-- The city-food-api uses the Supabase service-role key for server-side data access.
-- RLS bypass does not replace PostgreSQL table privileges; grant the API's required CRUD access.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE
  public.city_food_customer_profiles,
  public.city_food_reservations,
  public.city_food_restaurant_tables
TO service_role;
