begin;
-- The application connection is server-only. It sets these values per transaction.
-- Never expose that connection through a browser, Data API, or untrusted SQL endpoint.
create function app_user_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;
create function app_hotel_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.hotel_id', true), '')::uuid
$$;
create function app_role() returns text language sql stable as $$
  select nullif(current_setting('app.role', true), '')
$$;
create function app_can_work(p_hotel uuid) returns boolean language sql stable as $$
  select p_hotel = app_hotel_id() and app_role() in ('staff','admin')
$$;
create function app_owns_stay(p_hotel uuid, p_stay uuid) returns boolean language sql stable as $$
  select p_hotel = app_hotel_id() and app_role() = 'client'
    and exists(select 1 from stays s where s.id = p_stay and s.hotel_id = p_hotel and s.client_id = app_user_id())
$$;

alter table hotels enable row level security; alter table hotels force row level security;
create policy hotels_read on hotels for select using (published or app_can_work(id) or app_role() = 'bootstrap');
create policy hotels_bootstrap on hotels for insert with check (app_role() = 'bootstrap');
create policy hotels_admin on hotels for update using (id = app_hotel_id() and app_role() = 'admin')
  with check (id = app_hotel_id() and app_role() = 'admin');

alter table memberships enable row level security; alter table memberships force row level security;
create policy memberships_read on memberships for select using (
  user_id = app_user_id() or (hotel_id = app_hotel_id() and app_role() = 'admin'));
create policy memberships_bootstrap on memberships for insert with check (app_role() = 'bootstrap');
create policy memberships_admin on memberships for insert with check
  (hotel_id = app_hotel_id() and app_role() = 'admin' and role in ('client','staff'));

alter table rooms enable row level security; alter table rooms force row level security;
create policy rooms_read on rooms for select using (app_can_work(hotel_id) or
  (hotel_id = app_hotel_id() and app_role() = 'client' and exists
    (select 1 from stays where stays.room_id = rooms.id and stays.client_id = app_user_id())));
create policy rooms_admin on rooms for all using (hotel_id = app_hotel_id() and app_role() = 'admin')
  with check (hotel_id = app_hotel_id() and app_role() = 'admin');

alter table stays enable row level security; alter table stays force row level security;
create policy stays_read on stays for select using
  (app_can_work(hotel_id) or (hotel_id = app_hotel_id() and client_id = app_user_id()));
create policy stays_admin on stays for all using (hotel_id = app_hotel_id() and app_role() = 'admin')
  with check (hotel_id = app_hotel_id() and app_role() = 'admin');

alter table stay_inquiries enable row level security; alter table stay_inquiries force row level security;
create policy inquiries_public_create on stay_inquiries for insert with check
  (exists(select 1 from hotels where hotels.id = hotel_id and hotels.published) and status = 'new');
create policy inquiries_work_read on stay_inquiries for select using (app_can_work(hotel_id));
create policy inquiries_work_update on stay_inquiries for update using (app_can_work(hotel_id))
  with check (app_can_work(hotel_id));

alter table menu_items enable row level security; alter table menu_items force row level security;
create policy menu_read on menu_items for select using
  (app_can_work(hotel_id) or (hotel_id = app_hotel_id() and app_role() = 'client' and available));
create policy menu_admin on menu_items for all using (hotel_id = app_hotel_id() and app_role() = 'admin')
  with check (hotel_id = app_hotel_id() and app_role() = 'admin');

alter table orders enable row level security; alter table orders force row level security;
create policy orders_read on orders for select using (app_can_work(hotel_id) or app_owns_stay(hotel_id, stay_id));
create policy orders_create on orders for insert with check (app_owns_stay(hotel_id, stay_id) and status = 'new');
create policy orders_work_update on orders for update using (app_can_work(hotel_id)) with check (app_can_work(hotel_id));

alter table order_items enable row level security; alter table order_items force row level security;
create policy order_items_read on order_items for select using (app_can_work(hotel_id) or exists
  (select 1 from orders o where o.id = order_id and app_owns_stay(o.hotel_id, o.stay_id)));
create policy order_items_create on order_items for insert with check (exists
  (select 1 from orders o where o.id = order_id and o.status = 'new' and app_owns_stay(o.hotel_id, o.stay_id)));

alter table service_requests enable row level security; alter table service_requests force row level security;
create policy requests_read on service_requests for select using (app_can_work(hotel_id) or app_owns_stay(hotel_id, stay_id));
create policy requests_create on service_requests for insert with check (app_owns_stay(hotel_id, stay_id) and status = 'new');
create policy requests_work_update on service_requests for update using (app_can_work(hotel_id)) with check (app_can_work(hotel_id));

alter table messages enable row level security; alter table messages force row level security;
create policy messages_read on messages for select using (app_can_work(hotel_id) or app_owns_stay(hotel_id, stay_id));
create policy messages_create on messages for insert with check
  (sender_id = app_user_id() and (app_can_work(hotel_id) or app_owns_stay(hotel_id, stay_id)));

alter table reviews enable row level security; alter table reviews force row level security;
create policy reviews_read on reviews for select using (app_can_work(hotel_id) or app_owns_stay(hotel_id, stay_id));
create policy reviews_create on reviews for insert with check
  (client_id = app_user_id() and app_owns_stay(hotel_id, stay_id));

alter table audit_events enable row level security; alter table audit_events force row level security;
create policy audit_admin_read on audit_events for select using
  (hotel_id = app_hotel_id() and app_role() = 'admin');
create policy audit_work_create on audit_events for insert with check
  (app_can_work(hotel_id) and actor_id = app_user_id());
insert into schema_migrations(version) values ('002_access') on conflict do nothing;
commit;
