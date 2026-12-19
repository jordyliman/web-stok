-- Read API for the transaction detail page and the audit log page.
-- Both are security invoker: the caller's RLS applies.

-- One transaction, deleted or not, with items, totals and people's names.
create function public.get_transaction(p_id uuid)
returns table (
  id uuid,
  type public.trx_type,
  trx_date date,
  party_name text,
  note text,
  created_at timestamptz,
  created_by_name text,
  updated_at timestamptz,
  deleted_at timestamptz,
  deleted_by_name text,
  total_qty bigint,
  total_value bigint,
  items jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    t.id,
    t.type,
    t.trx_date,
    t.party_name,
    t.note,
    t.created_at,
    creator.display_name,
    t.updated_at,
    t.deleted_at,
    remover.display_name,
    coalesce(sum(ti.qty), 0)::bigint,
    coalesce(sum(ti.qty::bigint * ti.unit_price), 0)::bigint,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'product_id', p.id,
          'code', p.code,
          'name', p.name,
          'model_type', p.model_type,
          'is_active', p.is_active,
          'qty', ti.qty,
          'unit_price', ti.unit_price
        )
        order by p.code
      ) filter (where ti.id is not null),
      '[]'::jsonb
    )
  from public.transactions t
  left join public.transaction_items ti on ti.transaction_id = t.id
  left join public.products p on p.id = ti.product_id
  left join public.profiles creator on creator.id = t.created_by
  left join public.profiles remover on remover.id = t.deleted_by
  where t.id = p_id
  group by t.id, creator.display_name, remover.display_name;
$$;

-- Audit log entries, newest first, optionally for one entity. Page with
-- p_before_id: pass the smallest id of the previous page.
create function public.audit_entries(
  p_entity text default null,
  p_entity_id uuid default null,
  p_before_id bigint default null,
  p_limit integer default 100
)
returns table (
  id bigint,
  entity text,
  entity_id uuid,
  action text,
  changed_at timestamptz,
  changed_by_name text,
  before jsonb,
  after jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.entity, a.entity_id, a.action, a.changed_at, pr.display_name, a.before, a.after
  from public.audit_log a
  left join public.profiles pr on pr.id = a.changed_by
  where (p_entity is null or a.entity = p_entity)
    and (p_entity_id is null or a.entity_id = p_entity_id)
    and (p_before_id is null or a.id < p_before_id)
  order by a.id desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$$;

revoke execute on function
  public.get_transaction(uuid),
  public.audit_entries(text, uuid, bigint, integer)
  from public, anon;
grant execute on function
  public.get_transaction(uuid),
  public.audit_entries(text, uuid, bigint, integer)
  to authenticated;
