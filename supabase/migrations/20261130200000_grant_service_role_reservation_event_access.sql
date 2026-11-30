-- The city-food-api writes reservation lifecycle events using the service role.
-- Grant explicit table privileges; service-role RLS bypass does not replace SQL grants.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.city_food_reservation_events
TO service_role;
