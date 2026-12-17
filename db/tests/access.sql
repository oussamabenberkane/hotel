-- Run against a disposable Neon branch only, after migrations. Rolls back fixtures.
begin;
select set_config('app.role','bootstrap',true);
insert into hotels(id,slug,name,city,district,category,published)
values ('00000000-0000-4000-8000-000000000001','test-a','A','Alger','Centre','ville',true),
       ('00000000-0000-4000-8000-000000000002','test-b','B','Oran','Centre','ville',true),
       ('00000000-0000-4000-8000-000000000003','test-private','C','Alger','Centre','ville',false);
insert into users(id,email,full_name,password_hash)
values ('10000000-0000-4000-8000-000000000001','a@test.invalid','A','test'),
       ('10000000-0000-4000-8000-000000000002','b@test.invalid','B','test');
insert into memberships(user_id,hotel_id,role) values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','client'),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','staff');
select set_config('app.user_id','10000000-0000-4000-8000-000000000001',true),
       set_config('app.hotel_id','00000000-0000-4000-8000-000000000001',true),
       set_config('app.role','admin',true);
insert into stays(id,hotel_id,client_id,arrival_date,departure_date,status) values
('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','2027-01-01','2027-01-03','active');
insert into message_triage(hotel_id,stay_id) values
('00000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into operation_events(hotel_id,entity_type,entity_id,actor_id,detail) values
('00000000-0000-4000-8000-000000000001','message','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Test');
select set_config('app.user_id','10000000-0000-4000-8000-000000000002',true),
       set_config('app.hotel_id','00000000-0000-4000-8000-000000000002',true),
       set_config('app.role','staff',true);
do $$ begin
  if exists(select 1 from stays where id = '20000000-0000-4000-8000-000000000001') then
    raise exception 'cross-hotel staff read permitted';
  end if;
  if exists(select 1 from message_triage) then raise exception 'cross-hotel message triage read permitted'; end if;
  if exists(select 1 from operation_events) then raise exception 'cross-hotel operation history read permitted'; end if;
  begin
    insert into service_requests(hotel_id,stay_id,kind) values
      ('00000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','test');
    raise exception 'cross-hotel write permitted';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('app.user_id','10000000-0000-4000-8000-000000000001',true),
       set_config('app.hotel_id','00000000-0000-4000-8000-000000000001',true),
       set_config('app.role','client',true);
do $$ begin
  if not exists(select 1 from stays where id = '20000000-0000-4000-8000-000000000001') then
    raise exception 'client own stay hidden';
  end if;
  if exists(select 1 from stay_inquiries) then raise exception 'client inbox read permitted'; end if;
  if exists(select 1 from message_triage) then raise exception 'client triage read permitted'; end if;
  if exists(select 1 from operation_events) then raise exception 'client operation history read permitted'; end if;
end $$;
select set_config('app.user_id','',true), set_config('app.hotel_id','',true), set_config('app.role','',true);
do $$ begin
  if exists(select 1 from stays) then raise exception 'anonymous stay read permitted'; end if;
  if exists(select 1 from stay_inquiries) then raise exception 'anonymous inbox read permitted'; end if;
end $$;
insert into stay_inquiries(hotel_id,full_name,email,arrival_date,departure_date,guests)
values ('00000000-0000-4000-8000-000000000001','Test User','test@example.invalid','2027-01-01','2027-01-03',2);
do $$ begin
  begin
    insert into stay_inquiries(hotel_id,full_name,email,arrival_date,departure_date,guests)
    values ('00000000-0000-4000-8000-000000000003','Test User','test@example.invalid','2027-01-01','2027-01-03',2);
    raise exception 'anonymous inquiry for unpublished hotel permitted';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
