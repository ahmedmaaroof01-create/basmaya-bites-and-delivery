-- Mat3amkom category emoji and expense ledger; additive and non-destructive.
alter table public.city_food_categories
  add column if not exists icon_emoji text not null default '🍽️';

create table if not exists public.city_food_expenses (
  id uuid primary key default gen_random_uuid(),
  amount_iqd bigint not null check (amount_iqd > 0),
  category text not null check (length(trim(category)) between 1 and 80),
  description text not null default '',
  expense_date date not null default (now() at time zone 'Asia/Baghdad')::date,
  payment_method text not null default 'cash',
  created_at timestamptz not null default now()
);
create index if not exists city_food_expenses_expense_date_idx
  on public.city_food_expenses (expense_date desc, created_at desc);
alter table public.city_food_expenses enable row level security;

-- Give the existing live categories their appropriate initial emoji.
update public.city_food_categories
set icon_emoji = case slug
  when 'sandwiches' then '🥪'
  when 'crispy' then '🍗'
  when 'appetizers' then '🍟'
  when 'pizza' then '🍕'
  when 'drinks' then '🥤'
  else icon_emoji
end
where slug in ('sandwiches','crispy','appetizers','pizza','drinks');
