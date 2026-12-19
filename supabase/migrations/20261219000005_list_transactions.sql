-- Read API for the transaction list page: one row per transaction with its
-- items, totals and the creator's name, filtered by date range, type and
-- product. security invoker: the caller's RLS applies.

create function public.list_transactions(
  p_from date default null,
  p_to date default null,
  p_type public.trx_type default null,
  p_product_id uuid default null,
  p_include_deleted boolean default false,
  p_limit integer default 200
)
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
    pr.display_name,
    t.updated_at,
    t.deleted_at,
    coalesce(sum(ti.qty), 0)::bigint,
    coalesce(sum(ti.qty::bigint * ti.unit_price), 0)::bigint,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'product_id', p.id,
          'code', p.code,
          'name', p.name,
          'model_type', p.model_type,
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
  left join public.profiles pr on pr.id = t.created_by
  where (p_from is null or t.trx_date >= p_from)
    and (p_to is null or t.trx_date <= p_to)
    and (p_type is null or t.type = p_type)
    and (p_include_deleted or t.deleted_at is null)
    and (
      p_product_id is null
      or exists (
        select 1 from public.transaction_items f
        where f.transaction_id = t.id and f.product_id = p_product_id
      )
    )
  group by t.id, pr.display_name
  order by t.trx_date desc, t.created_at desc, t.id
  limit greatest(1, least(coalesce(p_limit, 200), 1000));
$$;

revoke execute on function
  public.list_transactions(date, date, public.trx_type, uuid, boolean, integer)
  from public, anon;
grant execute on function
  public.list_transactions(date, date, public.trx_type, uuid, boolean, integer)
  to authenticated;
