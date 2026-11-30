-- Switch new public orders from the legacy trial source to normal web orders.
-- Existing order records are intentionally left unchanged.
UPDATE public.city_food_settings
SET value = jsonb_set(
  jsonb_set(
    jsonb_set(value, '{enabled}', 'false'::jsonb, true),
    '{synthetic_data_only}', 'false'::jsonb, true
  ),
  '{label}', '"التشغيل الفعلي"'::jsonb, true
)
WHERE key = 'trial_mode'
  AND jsonb_typeof(value) = 'object';

CREATE OR REPLACE FUNCTION public.city_food_create_order(
  p_customer_name text,
  p_customer_phone text,
  p_building_letter text,
  p_building_number text,
  p_apartment_number text,
  p_customer_note text,
  p_subtotal numeric,
  p_delivery_fee numeric,
  p_items jsonb,
  p_tracking_token_hash text
)
RETURNS TABLE(order_id uuid, order_number bigint, total numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_order_id uuid;
  v_order_number bigint;
  v_total numeric;
  v_item jsonb;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2
     or length(regexp_replace(coalesce(p_customer_phone,''), '\s', '', 'g')) < 7
     or length(trim(coalesce(p_building_number,''))) = 0
     or length(trim(coalesce(p_apartment_number,''))) = 0
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 30
     or p_subtotal < 0 or p_delivery_fee < 0 then
    raise exception 'invalid order payload';
  end if;

  v_total := p_subtotal + p_delivery_fee;

  insert into public.city_food_orders(
    customer_name, customer_phone, address_text, building_letter,
    building_number, apartment_number, customer_note, notes,
    subtotal, delivery_fee, total, status, payment_method, payment_status, source
  ) values (
    trim(p_customer_name), trim(p_customer_phone),
    concat_ws(' / ', nullif(trim(p_building_letter),''), trim(p_building_number), trim(p_apartment_number)),
    nullif(trim(p_building_letter),''), trim(p_building_number), trim(p_apartment_number),
    nullif(trim(p_customer_note),''), nullif(trim(p_customer_note),''),
    p_subtotal, p_delivery_fee, v_total, 'pending', 'cash_on_delivery', 'unpaid', 'web'
  ) returning id, city_food_orders.order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    insert into public.city_food_order_items(
      order_id, product_id, product_name, unit_price, quantity, selected_options, line_total
    ) values (
      v_order_id,
      nullif(v_item->>'product_id','')::uuid,
      v_item->>'product_name',
      (v_item->>'unit_price')::numeric,
      (v_item->>'quantity')::integer,
      coalesce(v_item->'selected_options','[]'::jsonb),
      (v_item->>'line_total')::numeric
    );
  end loop;

  insert into public.city_food_order_tracking(order_id, token_hash)
  values (v_order_id, p_tracking_token_hash);

  insert into public.city_food_order_status_events(order_id, previous_status, new_status, reason)
  values (v_order_id, null, 'pending', 'Website order');

  insert into public.city_food_notifications(order_id, event_key, title_ar, body_ar)
  values (v_order_id, 'order_created', 'طلب جديد', 'تم استلام طلب جديد');

  return query select v_order_id, v_order_number, v_total;
end;
$function$;
