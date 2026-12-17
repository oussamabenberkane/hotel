-- Aqua Hotel: independent schema. Run with psql -v ON_ERROR_STOP=1.
begin;
create extension if not exists pgcrypto;
create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now());

create table hotels (
  id uuid primary key default gen_random_uuid(), slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null, city text not null, district text not null, tagline text not null default '',
  description text not null default '', category text not null check (category in ('littoral','ville','désert')),
  address text, phone text, email text, amenities text[] not null default '{}', photos jsonb not null default '[]',
  indicative_price_dzd integer check (indicative_price_dzd is null or indicative_price_dzd >= 0),
  published boolean not null default false, timezone text not null default 'Africa/Algiers',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table users (
  id uuid primary key default gen_random_uuid(), email text not null unique check (email = lower(email)),
  full_name text not null, password_hash text not null, disabled_at timestamptz,
  created_at timestamptz not null default now()
);
create table memberships (
  user_id uuid not null references users(id) on delete cascade, hotel_id uuid not null references hotels(id) on delete cascade,
  role text not null check (role in ('client','staff','admin')),
  primary key (user_id, hotel_id)
);
create table sessions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique, expires_at timestamptz not null, revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions(user_id, expires_at);
create table rooms (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  code text not null, name text not null, active boolean not null default true, unique (hotel_id, code), unique (hotel_id, id)
);
create table stays (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  client_id uuid not null references users(id), room_id uuid,
  arrival_date date not null, departure_date date not null, status text not null default 'planned'
    check (status in ('planned','active','completed','cancelled')),
  created_at timestamptz not null default now(), check (departure_date > arrival_date),
  foreign key (hotel_id, room_id) references rooms(hotel_id, id), unique (hotel_id, id)
);
create index stays_client_idx on stays(client_id, status);
create table stay_inquiries (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  full_name text not null check (length(full_name) between 2 and 100),
  email text not null, phone text not null default '', arrival_date date not null, departure_date date not null,
  guests integer not null check (guests between 1 and 20), message text not null default '',
  status text not null default 'new' check (status in ('new','in_progress','closed')),
  created_at timestamptz not null default now(), check (departure_date > arrival_date),
  check (length(message) <= 1000), check (length(phone) <= 30)
);
create index stay_inquiries_inbox_idx on stay_inquiries(hotel_id, status, created_at desc);
create table menu_items (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  name text not null, description text not null default '', price_dzd integer not null check (price_dzd >= 0),
  available boolean not null default true, unique (hotel_id, id)
);
create table orders (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  stay_id uuid not null, status text not null default 'new' check (status in ('new','accepted','preparing','delivered','cancelled')),
  total_dzd integer not null default 0 check (total_dzd >= 0), created_at timestamptz not null default now(),
  foreign key (hotel_id, stay_id) references stays(hotel_id, id), unique (hotel_id, id)
);
create table order_items (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null, order_id uuid not null,
  menu_item_id uuid not null, quantity integer not null check (quantity between 1 and 99),
  unit_price_dzd integer not null check (unit_price_dzd >= 0),
  foreign key (hotel_id, order_id) references orders(hotel_id, id),
  foreign key (hotel_id, menu_item_id) references menu_items(hotel_id, id)
);
create table service_requests (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id), stay_id uuid not null,
  kind text not null, detail text not null default '', status text not null default 'new'
    check (status in ('new','assigned','resolved','cancelled')),
  created_at timestamptz not null default now(), foreign key (hotel_id, stay_id) references stays(hotel_id, id)
);
create table messages (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id), stay_id uuid not null,
  sender_id uuid not null references users(id), body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(), foreign key (hotel_id, stay_id) references stays(hotel_id, id)
);
create table reviews (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id), stay_id uuid not null,
  client_id uuid not null references users(id), rating integer not null check (rating between 1 and 5),
  body text not null default '', created_at timestamptz not null default now(),
  foreign key (hotel_id, stay_id) references stays(hotel_id, id), unique (stay_id, client_id)
);
create table audit_events (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id), actor_id uuid references users(id),
  action text not null, entity_type text not null, entity_id uuid, created_at timestamptz not null default now()
);
insert into schema_migrations(version) values ('001_foundation') on conflict do nothing;
commit;
