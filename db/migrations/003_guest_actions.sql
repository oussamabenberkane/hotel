begin;
drop policy hotels_read on hotels;
create policy hotels_read on hotels for select using (published or app_can_work(id) or (id = app_hotel_id() and app_role() = 'client') or app_role() = 'bootstrap');
alter table orders add column client_request_key uuid;
create unique index orders_client_request_key_idx on orders(hotel_id, stay_id, client_request_key) where client_request_key is not null;
alter table service_requests add column priority text not null default 'normal' check (priority in ('normal', 'urgent'));
alter table service_requests add column client_request_key uuid;
create unique index service_requests_client_request_key_idx on service_requests(hotel_id, stay_id, client_request_key) where client_request_key is not null;
alter table messages add column client_request_key uuid;
create unique index messages_client_request_key_idx on messages(hotel_id, stay_id, client_request_key) where client_request_key is not null;
create table auth_login_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  created_at timestamptz not null default now()
);
create index auth_login_attempts_recent_idx on auth_login_attempts(email, created_at desc);
insert into schema_migrations(version) values ('003_guest_actions') on conflict do nothing;
commit;
