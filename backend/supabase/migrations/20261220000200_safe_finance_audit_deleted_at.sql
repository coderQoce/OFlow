-- Avoid record-field errors when the shared audit trigger handles tables without soft-delete columns.
create or replace function public.audit_finance_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_org_id uuid;
  target_id uuid;
  actor uuid;
  change_action text;
  details jsonb;
  changed_fields jsonb;
begin
  target_org_id := coalesce(new.organization_id, old.organization_id);
  target_id := coalesce(new.id, old.id);
  actor := coalesce(
    auth.uid(),
    nullif(coalesce(to_jsonb(new)->>'created_by', to_jsonb(old)->>'created_by'), '')::uuid
  );
  change_action := lower(tg_table_name) || '_' || lower(tg_op);
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(new_field.key order by new_field.key), '[]'::jsonb)
    into changed_fields
    from jsonb_each(to_jsonb(new)) as new_field(key, value)
    left join jsonb_each(to_jsonb(old)) as old_field(key, value) using (key)
    where new_field.value is distinct from old_field.value
      and new_field.key not in ('updated_at', 'change_reason');
  else
    select coalesce(jsonb_agg(field.key order by field.key), '[]'::jsonb)
    into changed_fields
    from jsonb_object_keys(case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) as field(key)
    where field.key not in ('updated_at', 'created_at');
  end if;
  details := jsonb_build_object('operation', tg_op, 'changed_fields', changed_fields);
  if tg_table_name = 'transactions' then
    details := details || jsonb_build_object('change_reason', to_jsonb(new)->>'change_reason');
  end if;
  if tg_op = 'UPDATE'
    and tg_table_name = 'transactions'
    and (to_jsonb(new)->>'deleted_at') is not null
    and (to_jsonb(old)->>'deleted_at') is null then
    change_action := 'transaction_soft_deleted';
    details := details || jsonb_build_object('deletion_reason', to_jsonb(new)->>'deletion_reason');
  end if;
  insert into public.activity_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
  values (target_org_id, actor, change_action, tg_table_name, target_id, details);
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

