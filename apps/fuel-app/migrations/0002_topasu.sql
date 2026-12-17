-- TOPASU Fuel — rewards-first ledger, stations, fleet, operational snapshots.

create table if not exists profiles (
  user_id text primary key,
  display_name text,
  phone text,
  pin_set boolean not null default false,
  referral_code text unique not null,
  referred_by text,
  kyc_status text not null default 'unverified',
  created_at timestamptz not null default now()
);

create table if not exists wallets (
  user_id text primary key,
  fuel_credit_kobo integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists reward_ledger (
  id serial primary key,
  user_id text not null,
  entry_type text not null,
  points integer not null,
  description text not null,
  ref_type text,
  ref_id text,
  created_at timestamptz not null default now()
);
create index if not exists reward_ledger_user_idx on reward_ledger (user_id, created_at desc);

create table if not exists stations (
  id text primary key,
  name text not null,
  area text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  status text not null default 'open',
  partner_tier text not null default 'standard'
);

create table if not exists pumps (
  id text primary key,
  station_id text not null references stations(id),
  pump_number text not null,
  product_code text not null,
  status text not null default 'online'
);

create table if not exists fuel_products (
  code text primary key,
  name text not null,
  unit text not null default 'litre',
  price_kobo integer not null
);

create table if not exists fuel_transactions (
  id text primary key,
  user_id text not null,
  station_id text not null,
  pump_id text not null,
  product_code text not null,
  litres numeric(10,2) not null,
  amount_kobo integer not null,
  payment_method text not null,
  rewards_applied integer not null default 0,
  points_earned integer not null default 0,
  status text not null,
  risk_score integer not null default 0,
  fleet_vehicle_id text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists fuel_tx_user_idx on fuel_transactions (user_id, created_at desc);
create index if not exists fuel_tx_station_idx on fuel_transactions (station_id, created_at desc);

create table if not exists payments (
  id serial primary key,
  transaction_id text not null,
  user_id text not null,
  method text not null,
  amount_kobo integer not null,
  status text not null,
  provider_ref text,
  created_at timestamptz not null default now()
);

create table if not exists reward_rules (
  id serial primary key,
  code text unique not null,
  name text not null,
  naira_per_point integer not null default 100,
  multiplier numeric(6,2) not null default 1,
  bonus_points integer not null default 0,
  active boolean not null default true,
  rule_window text not null default 'always',
  notes text
);

create table if not exists merchant_tickets (
  id text primary key,
  station_id text not null,
  pump_id text not null,
  product_code text not null,
  litres numeric(10,2),
  amount_kobo integer not null,
  code text not null,
  status text not null default 'open',
  created_by text not null,
  claimed_by text,
  transaction_id text,
  created_at timestamptz not null default now()
);
create index if not exists merchant_tickets_code_idx on merchant_tickets (code);
create index if not exists merchant_tickets_status_idx on merchant_tickets (status, created_at desc);

create table if not exists fleet_accounts (
  id text primary key,
  owner_user_id text not null unique,
  company_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists fleet_vehicles (
  id text primary key,
  fleet_id text not null,
  owner_user_id text not null,
  plate text not null,
  label text not null,
  monthly_limit_kobo integer not null,
  driver_name text,
  created_at timestamptz not null default now()
);
create index if not exists fleet_vehicles_owner_idx on fleet_vehicles (owner_user_id);

create table if not exists fraud_events (
  id serial primary key,
  user_id text,
  transaction_id text,
  reason text not null,
  score integer not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id serial primary key,
  user_id text not null,
  title text not null,
  body text not null,
  kind text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists station_daily_stats (
  station_id text not null,
  day date not null,
  sales_kobo bigint not null,
  litres numeric(12,2) not null,
  tx_count integer not null,
  rewards_issued integer not null,
  primary key (station_id, day)
);

create table if not exists token_ops (
  id serial primary key,
  status text not null default 'not_launched',
  notes text,
  updated_at timestamptz not null default now()
);

insert into fuel_products (code, name, unit, price_kobo) values
  ('PMS', 'Premium Motor Spirit', 'litre', 104500),
  ('AGO', 'Automotive Gas Oil', 'litre', 128000),
  ('DPK', 'Dual Purpose Kerosene', 'litre', 112000),
  ('JET', 'Jet A1', 'litre', 145000)
on conflict (code) do nothing;

insert into stations (id, name, area, address, lat, lng, status, partner_tier) values
  ('ST-0001', 'TOPASU Yard', 'Ikorodu Garage', 'Lagos–Ikorodu Rd, Garage, Ikorodu', 6.6194, 3.5105, 'open', 'flagship'),
  ('ST-0002', 'Agric Corridor', 'Agric', 'Ikorodu Rd, Agric, Ikorodu', 6.6012, 3.4911, 'open', 'standard'),
  ('ST-0003', 'Ijede Marine', 'Ijede', 'Ijede Rd, Ijede waterfront', 6.6401, 3.5964, 'open', 'marine'),
  ('ST-0004', 'Mile 12 Gate', 'Ketu', 'Ikorodu Rd, Mile 12', 6.5862, 3.3874, 'open', 'standard'),
  ('ST-0005', 'Ojota Junction', 'Ojota', 'Ikorodu Rd / Iyana Oworo, Ojota', 6.5868, 3.3791, 'open', 'standard'),
  ('ST-0006', 'Berger Gateway', 'OPIC Berger', 'Lagos–Ibadan Expwy, Berger', 6.6374, 3.3332, 'open', 'standard'),
  ('ST-0007', 'Maryland Exchange', 'Maryland', 'Ikorodu Rd, Maryland', 6.5764, 3.3678, 'open', 'standard'),
  ('ST-0008', 'Lekki Phase 1', 'Lekki', 'Admiralty Way, Lekki Phase 1', 6.4472, 3.4718, 'open', 'premium'),
  ('ST-0009', 'Apapa Wharf', 'Apapa', 'Wharf Rd, Apapa port corridor', 6.4491, 3.3654, 'open', 'marine'),
  ('ST-0010', 'Ikorodu Jetty', 'Ikorodu waterfront', 'Ibeshe / jetty access, Ikorodu', 6.6051, 3.5052, 'open', 'marine'),
  ('ST-0011', 'Epe Road Yard', 'Epe', 'Ikorodu–Epe Rd', 6.5840, 3.9830, 'open', 'standard'),
  ('ST-0012', 'Ikeja GRA', 'Ikeja', 'Obafemi Awolowo Way, Ikeja', 6.6018, 3.3512, 'open', 'premium')
on conflict (id) do nothing;

insert into pumps (id, station_id, pump_number, product_code, status) values
  ('P-0001-01', 'ST-0001', '01', 'PMS', 'online'),
  ('P-0001-02', 'ST-0001', '02', 'PMS', 'online'),
  ('P-0001-03', 'ST-0001', '03', 'AGO', 'online'),
  ('P-0001-04', 'ST-0001', '04', 'PMS', 'online'),
  ('P-0002-01', 'ST-0002', '01', 'PMS', 'online'),
  ('P-0002-02', 'ST-0002', '02', 'AGO', 'online'),
  ('P-0002-03', 'ST-0002', '03', 'DPK', 'online'),
  ('P-0003-01', 'ST-0003', '01', 'PMS', 'online'),
  ('P-0003-02', 'ST-0003', '02', 'AGO', 'online'),
  ('P-0003-03', 'ST-0003', '03', 'JET', 'online'),
  ('P-0004-01', 'ST-0004', '01', 'PMS', 'online'),
  ('P-0004-02', 'ST-0004', '02', 'PMS', 'online'),
  ('P-0004-03', 'ST-0004', '03', 'AGO', 'online'),
  ('P-0005-01', 'ST-0005', '01', 'PMS', 'online'),
  ('P-0005-02', 'ST-0005', '02', 'AGO', 'online'),
  ('P-0006-01', 'ST-0006', '01', 'PMS', 'online'),
  ('P-0006-02', 'ST-0006', '02', 'AGO', 'online'),
  ('P-0006-03', 'ST-0006', '03', 'PMS', 'online'),
  ('P-0007-01', 'ST-0007', '01', 'PMS', 'online'),
  ('P-0007-02', 'ST-0007', '02', 'AGO', 'online'),
  ('P-0008-01', 'ST-0008', '01', 'PMS', 'online'),
  ('P-0008-02', 'ST-0008', '02', 'PMS', 'online'),
  ('P-0008-03', 'ST-0008', '03', 'AGO', 'online'),
  ('P-0009-01', 'ST-0009', '01', 'AGO', 'online'),
  ('P-0009-02', 'ST-0009', '02', 'JET', 'online'),
  ('P-0009-03', 'ST-0009', '03', 'PMS', 'online'),
  ('P-0010-01', 'ST-0010', '01', 'PMS', 'online'),
  ('P-0010-02', 'ST-0010', '02', 'AGO', 'online'),
  ('P-0010-03', 'ST-0010', '03', 'JET', 'online'),
  ('P-0011-01', 'ST-0011', '01', 'PMS', 'online'),
  ('P-0011-02', 'ST-0011', '02', 'AGO', 'online'),
  ('P-0012-01', 'ST-0012', '01', 'PMS', 'online'),
  ('P-0012-02', 'ST-0012', '02', 'PMS', 'online'),
  ('P-0012-03', 'ST-0012', '03', 'AGO', 'online')
on conflict (id) do nothing;

insert into reward_rules (code, name, naira_per_point, multiplier, bonus_points, active, rule_window, notes) values
  ('standard', 'Standard earn', 100, 1, 0, true, 'always', 'Every ₦100 spent earns 1 TOPASU point'),
  ('weekend', 'Weekend accelerator', 100, 2, 0, true, 'weekend', 'Saturday–Sunday: 2× points'),
  ('first_purchase', 'First fill bonus', 100, 1, 1000, true, 'first_purchase', '1,000 bonus points on first paid fill'),
  ('referral', 'Referral bonus', 100, 1, 500, true, 'referral', '500 points to the inviter when a referred customer pays'),
  ('fleet', 'Fleet earn', 100, 1.25, 0, true, 'fleet', '1.25× on fleet-tagged fills'),
  ('redemption', 'Redemption rate', 1, 1, 0, true, 'always', '1 point = ₦1 fuel credit inside TOPASU')
on conflict (code) do nothing;

insert into token_ops (status, notes) values
  ('not_launched', 'TOPASU Points are a closed-loop loyalty ledger. No freely tradable digital asset is issued. Phase 2 tokenization requires legal review, SEC pathway, and a separate token service.')
on conflict do nothing;

-- Corridor operational snapshot (unowned station stats for dashboards).
insert into station_daily_stats (station_id, day, sales_kobo, litres, tx_count, rewards_issued)
select
  s.id,
  (current_date - g.d),
  (420000000 + (hashtext(s.id || g.d::text) % 180000000))::bigint,
  (3800 + abs(hashtext(s.id || 'l' || g.d::text) % 2200))::numeric,
  (80 + abs(hashtext(s.id || 't' || g.d::text) % 70)),
  (3800 + abs(hashtext(s.id || 'r' || g.d::text) % 2400))
from stations s
cross join generate_series(0, 13) as g(d)
on conflict do nothing;
