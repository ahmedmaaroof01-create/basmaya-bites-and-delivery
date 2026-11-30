-- Per-user, per-device Web Push subscriptions. No production apply in this PR.
create table if not exists public.city_food_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  expiration_time timestamptz,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint city_food_push_endpoint_https check (endpoint ~ '^https://'),
  constraint city_food_push_p256dh_nonempty check (length(p256dh) between 20 and 200),
  constraint city_food_push_auth_nonempty check (length(auth) between 8 and 200),
  constraint city_food_push_user_endpoint_unique unique (user_id, endpoint)
);

create index if not exists city_food_push_subscriptions_user_id_idx
  on public.city_food_push_subscriptions (user_id);

alter table public.city_food_push_subscriptions enable row level security;

create policy "Users can read their own push subscriptions"
  on public.city_food_push_subscriptions for select
  to authenticated using (auth.uid() = user_id);

create policy "Users can create their own push subscriptions"
  on public.city_food_push_subscriptions for insert
  to authenticated with check (auth.uid() = user_id);

create policy "Users can update their own push subscriptions"
  on public.city_food_push_subscriptions for update
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete their own push subscriptions"
  on public.city_food_push_subscriptions for delete
  to authenticated using (auth.uid() = user_id);

comment on table public.city_food_push_subscriptions is
  'Web Push endpoint and encryption keys, scoped to the authenticated user and device.';
