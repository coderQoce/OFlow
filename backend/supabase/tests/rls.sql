begin;

select set_config('oflow.test.user_a', '<USER_A_AUTH_UUID>', true);
select set_config('oflow.test.user_b', '<USER_B_AUTH_UUID>', true);

do $$
declare
  user_a uuid := current_setting('oflow.test.user_a')::uuid;
  user_b uuid := current_setting('oflow.test.user_b')::uuid;
  organization_a uuid;
  organization_b uuid;
begin
  if not exists (select 1 from auth.users where id = user_a)
    or not exists (select 1 from auth.users where id = user_b) then
    raise exception 'Replace USER_A_AUTH_UUID and USER_B_AUTH_UUID with existing auth.users IDs';
  end if;

  insert into public.organizations (name, slug, created_by)
  values ('RLS Test A', 'rls-test-a-' || substr(user_a::text, 1, 8), user_a)
  returning id into organization_a;

  insert into public.organizations (name, slug, created_by)
  values ('RLS Test B', 'rls-test-b-' || substr(user_b::text, 1, 8), user_b)
  returning id into organization_b;

  insert into public.organization_members (organization_id, user_id, role, status)
  values
    (organization_a, user_a, 'super_admin', 'active'),
    (organization_b, user_b, 'super_admin', 'active');

  insert into public.business_records (
    organization_id, slug, name, record_type, created_by
  )
  values
    (organization_a, 'a-private-record', 'Private A', 'test', user_a),
    (organization_b, 'b-private-record', 'Private B', 'test', user_b);

  insert into public.transactions (
    organization_id, external_id, description, amount, created_by
  )
  values
    (organization_a, 'rls-a-' || substr(user_a::text, 1, 8), 'A test transaction', 10, user_a),
    (organization_b, 'rls-b-' || substr(user_b::text, 1, 8), 'B test transaction', 20, user_b);

  insert into public.notifications (organization_id, user_id, title)
  values
    (organization_a, user_a, 'A private notification'),
    (organization_b, user_b, 'B private notification');

  insert into public.activity_logs (organization_id, actor_id, action, entity_type)
  values
    (organization_a, user_a, 'rls_test', 'test'),
    (organization_b, user_b, 'rls_test', 'test');

  perform set_config('oflow.test.org_a', organization_a::text, true);
  perform set_config('oflow.test.org_b', organization_b::text, true);
end;
$$;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', current_setting('oflow.test.user_a'),
    'role', 'authenticated',
    'aud', 'authenticated'
  )::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.user_a'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);

do $$
declare
  organization_a uuid := current_setting('oflow.test.org_a')::uuid;
  organization_b uuid := current_setting('oflow.test.org_b')::uuid;
  changed_rows integer;
  cross_org_insert_denied boolean := false;
begin
  if exists (select 1 from public.organizations where id = organization_b) then
    raise exception 'User A can read organization B';
  end if;
  if exists (select 1 from public.organization_members where organization_id = organization_b) then
    raise exception 'User A can read organization B members';
  end if;
  if exists (select 1 from public.business_records where organization_id = organization_b) then
    raise exception 'User A can read organization B business records';
  end if;
  if exists (select 1 from public.transactions where organization_id = organization_b) then
    raise exception 'User A can read organization B transactions';
  end if;
  if exists (select 1 from public.notifications where organization_id = organization_b) then
    raise exception 'User A can read organization B notifications';
  end if;
  if exists (select 1 from public.activity_logs where organization_id = organization_b) then
    raise exception 'User A can read organization B activity logs';
  end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'User A cannot read their own profile';
  end if;
  if exists (
    select 1
    from public.profiles
    where user_id = current_setting('oflow.test.user_b')::uuid
  ) then
    raise exception 'User A can read User B profile data';
  end if;

  update public.organization_members
  set role = 'super_admin'
  where organization_id = organization_a and user_id = auth.uid();
  get diagnostics changed_rows = row_count;
  if changed_rows <> 0 then
    raise exception 'A user can modify their own organization role';
  end if;

  begin
    insert into public.transactions (organization_id, description, amount, created_by)
    values (organization_b, 'Forbidden cross-organization insert', 1, auth.uid());
  exception when insufficient_privilege then
    cross_org_insert_denied := true;
  end;
  if not cross_org_insert_denied then
    raise exception 'Cross-organization transaction insert was not denied';
  end if;
end;
$$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', current_setting('oflow.test.user_b'),
    'role', 'authenticated',
    'aud', 'authenticated'
  )::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.user_b'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);

do $$
declare
  organization_a uuid := current_setting('oflow.test.org_a')::uuid;
begin
  if exists (select 1 from public.organizations where id = organization_a) then
    raise exception 'User B can read organization A';
  end if;
  if exists (select 1 from public.business_records where organization_id = organization_a) then
    raise exception 'User B can read organization A business records';
  end if;
end;
$$;

rollback;
