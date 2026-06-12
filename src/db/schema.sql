-- ReviewRadar Database Schema
-- Run this in Supabase SQL Editor

create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  owner_telegram_id bigint not null,
  name text not null,
  yandex_org_id text,
  twogis_org_id text,
  plan text not null default 'trial',        -- trial | basic | pro
  plan_expires_at timestamptz,
  is_active boolean not null default true,
  notify_telegram_id bigint not null,        -- where to send alerts (owner or manager)
  created_at timestamptz not null default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  source text not null,                      -- yandex | twogis
  external_id text not null,                 -- unique review id from source
  author text,
  rating int not null check (rating between 1 and 5),
  text text,
  published_at timestamptz,
  ai_reply text,                             -- suggested reply from Claude
  is_notified boolean not null default false,
  created_at timestamptz not null default now(),
  unique(source, external_id)
);

create table if not exists weekly_reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  avg_rating numeric(3,2),
  total_reviews int default 0,
  positive_count int default 0,
  negative_count int default 0,
  summary text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  yookassa_payment_id text unique,
  amount int not null,
  status text not null default 'pending',    -- pending | succeeded | canceled
  plan text not null,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists reviews_business_id_idx on reviews(business_id);
create index if not exists reviews_is_notified_idx on reviews(is_notified);
create index if not exists businesses_owner_idx on businesses(owner_telegram_id);
