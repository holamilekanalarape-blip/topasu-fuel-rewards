create table if not exists payment_intents (
  reference text primary key,
  user_id text not null,
  station_id text not null,
  pump_id text not null,
  product_code text not null,
  litres numeric(10,2) not null,
  amount_kobo integer not null,
  due_kobo integer not null,
  payment_method text not null,
  rewards_to_apply integer not null default 0,
  fleet_vehicle_id text,
  ticket_id text,
  status text not null default 'initialized',
  authorization_url text,
  transaction_id text,
  created_at timestamptz not null default now()
);
create index if not exists payment_intents_user_idx on payment_intents (user_id, created_at desc);
