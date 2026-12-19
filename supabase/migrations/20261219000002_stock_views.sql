-- Stock is derived from non-deleted transactions:
--   stock = sum(stok_awal + masuk) - sum(keluar)

-- Signed quantity of one transaction type: stok_awal and masuk add, keluar subtracts.
create function public.trx_sign(p_type public.trx_type)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_type = 'keluar' then -1 else 1 end;
$$;

-- Sort order within one date: stok_awal and masuk count before keluar,
-- because transactions carry a date but no time.
create function public.trx_day_order(p_type public.trx_type)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_type = 'keluar' then 1 else 0 end;
$$;

-- Current stock per product. security_invoker makes the view respect the
-- caller's Row Level Security instead of the view owner's.
create view public.stock_current
with (security_invoker = true)
as
select
  p.id as product_id,
  p.code,
  p.name,
  p.model_type,
  p.is_active,
  coalesce(
    sum(ti.qty * public.trx_sign(t.type)) filter (where t.id is not null),
    0
  )::bigint as stock
from public.products p
left join public.transaction_items ti on ti.product_id = p.id
left join public.transactions t
  on t.id = ti.transaction_id
  and t.deleted_at is null
group by p.id;

-- Stock card: one row per transaction line of a product, with running balance.
-- Deleted transactions are only returned when p_include_deleted is true;
-- they never change the balance and their balance column is null.
create function public.stock_card(
  p_product_id uuid,
  p_include_deleted boolean default false
)
returns table (
  transaction_id uuid,
  item_id uuid,
  trx_date date,
  type public.trx_type,
  party_name text,
  note text,
  qty_in integer,
  qty_out integer,
  unit_price bigint,
  balance bigint,
  created_at timestamptz,
  deleted_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    t.id,
    ti.id,
    t.trx_date,
    t.type,
    t.party_name,
    t.note,
    case when t.type <> 'keluar' then ti.qty else 0 end,
    case when t.type = 'keluar' then ti.qty else 0 end,
    ti.unit_price,
    case
      when t.deleted_at is null then
        sum(case when t.deleted_at is null then ti.qty * public.trx_sign(t.type) else 0 end)
          over (
            order by t.trx_date, public.trx_day_order(t.type), t.created_at, t.id
            rows between unbounded preceding and current row
          )
    end::bigint,
    t.created_at,
    t.deleted_at
  from public.transaction_items ti
  join public.transactions t on t.id = ti.transaction_id
  where ti.product_id = p_product_id
    and (p_include_deleted or t.deleted_at is null)
  order by t.trx_date, public.trx_day_order(t.type), t.created_at, t.id;
$$;
