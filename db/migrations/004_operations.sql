begin;
alter table stay_inquiries add column assigned_to uuid references users(id), add column internal_note text not null default '', add column reply text not null default '', add column updated_at timestamptz not null default now(), add column version integer not null default 0;
alter table orders add column assigned_to uuid references users(id), add column updated_at timestamptz not null default now(), add column version integer not null default 0;
alter table service_requests add column assigned_to uuid references users(id), add column updated_at timestamptz not null default now(), add column version integer not null default 0;
create table message_triage (
  hotel_id uuid not null references hotels(id), stay_id uuid not null, assigned_to uuid references users(id),
  status text not null default 'new' check (status in ('new','in_progress','closed')),
  updated_at timestamptz not null default now(), version integer not null default 0,
  primary key (hotel_id, stay_id), foreign key (hotel_id, stay_id) references stays(hotel_id, id)
);
alter table message_triage enable row level security; alter table message_triage force row level security;
create policy message_triage_work on message_triage for all using (app_can_work(hotel_id)) with check (app_can_work(hotel_id));
create table operation_events (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  entity_type text not null check (entity_type in ('inquiry','order','request','message','stay','room','user','menu','hotel')),
  entity_id uuid not null, actor_id uuid not null references users(id),
  detail text not null check (length(detail) between 1 and 500), created_at timestamptz not null default now()
);
create index operation_events_entity_idx on operation_events(hotel_id, entity_type, entity_id, created_at desc);
alter table operation_events enable row level security; alter table operation_events force row level security;
create policy operation_events_work_read on operation_events for select using (app_can_work(hotel_id));
create policy operation_events_work_insert on operation_events for insert with check (app_can_work(hotel_id) and actor_id = app_user_id());
create policy memberships_admin_update on memberships for update using (hotel_id = app_hotel_id() and app_role() = 'admin') with check (hotel_id = app_hotel_id() and app_role() = 'admin' and role in ('client','staff'));
insert into schema_migrations(version) values ('004_operations') on conflict do nothing;
commit;
