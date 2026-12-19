-- Write path. The app never writes to the tables directly: every change goes
-- through these functions, which run in one database transaction, lock the
-- affected products, enforce the stock rule and write the audit log.
--
-- Error codes (SQLSTATE) the app can rely on:
--   SK001  stock would go negative (detail holds JSON: code, date, balance)
--   SK002  invalid input
--   SK003  row not found
--   42501  not signed in

-- ---------------------------------------------------------------------------
-- Helpers (internal: not executable by API roles)
-- ---------------------------------------------------------------------------

create function public.require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Anda harus login.' using errcode = '42501';
  end if;
  return v_user;
end;
$$;

-- '5 Des 2026'
create function public.format_date_id(p_date date)
returns text
language sql
immutable
set search_path = ''
as $$
  select extract(day from p_date)::int
    || ' '
    || (array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])
         [extract(month from p_date)::int]
    || ' '
    || extract(year from p_date)::int;
$$;

create function public.clean_text(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(p_value), '');
$$;

-- Rule 3: for every given product, the running balance at the end of every
-- date (stok_awal and masuk before keluar on the same date) must be >= 0.
-- Because additions come first within a date, the end-of-date balance is the
-- lowest point of that date, so checking per date is enough.
create function public.assert_stock_non_negative(p_product_ids uuid[])
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_bad record;
begin
  with daily as (
    select ti.product_id, t.trx_date, sum(ti.qty * public.trx_sign(t.type)) as delta
    from public.transaction_items ti
    join public.transactions t on t.id = ti.transaction_id
    where t.deleted_at is null
      and ti.product_id = any (p_product_ids)
    group by ti.product_id, t.trx_date
  ),
  running as (
    select product_id, trx_date,
           sum(delta) over (partition by product_id order by trx_date) as balance
    from daily
  )
  select p.code, r.trx_date, r.balance
  into v_bad
  from running r
  join public.products p on p.id = r.product_id
  where r.balance < 0
  order by r.trx_date, p.code
  limit 1;

  if found then
    raise exception 'Stok % pada % akan menjadi %. Transaksi ditolak.',
      v_bad.code, public.format_date_id(v_bad.trx_date), v_bad.balance
      using errcode = 'SK001',
            detail = json_build_object(
              'code', v_bad.code,
              'date', v_bad.trx_date,
              'balance', v_bad.balance
            )::text;
  end if;
end;
$$;

create function public.transaction_snapshot(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id,
    'type', t.type,
    'trx_date', t.trx_date,
    'party_name', t.party_name,
    'note', t.note,
    'created_by', t.created_by,
    'created_at', t.created_at,
    'updated_at', t.updated_at,
    'deleted_at', t.deleted_at,
    'deleted_by', t.deleted_by,
    'items', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'product_id', ti.product_id,
                 'code', p.code,
                 'name', p.name,
                 'qty', ti.qty,
                 'unit_price', ti.unit_price
               )
               order by p.code
             )
      from public.transaction_items ti
      join public.products p on p.id = ti.product_id
      where ti.transaction_id = t.id
    ), '[]'::jsonb)
  )
  from public.transactions t
  where t.id = p_id;
$$;

create function public.product_snapshot(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p) from public.products p where p.id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- Transactions
-- ---------------------------------------------------------------------------

-- Create (p_id null) or edit (p_id given) a transaction with its items.
-- p_items: [{"product_id": uuid, "qty": int > 0, "unit_price": int >= 0}, ...]
create function public.save_transaction(
  p_type public.trx_type,
  p_trx_date date,
  p_items jsonb,
  p_party_name text default null,
  p_note text default null,
  p_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_id uuid;
  v_trx public.transactions;
  v_before jsonb;
  v_elem jsonb;
  v_product uuid;
  v_qty numeric;
  v_price numeric;
  v_new_ids uuid[] := '{}';
  v_qtys integer[] := '{}';
  v_prices bigint[] := '{}';
  v_old_ids uuid[] := '{}';
  v_inactive text;
  v_missing integer;
begin
  if p_type is null then
    raise exception 'Jenis transaksi wajib diisi.' using errcode = 'SK002';
  end if;
  if p_trx_date is null then
    raise exception 'Tanggal transaksi wajib diisi.' using errcode = 'SK002';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Transaksi harus berisi minimal 1 barang.' using errcode = 'SK002';
  end if;

  -- Validate and collect the item lines.
  for v_elem in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_elem) <> 'object' or jsonb_typeof(v_elem -> 'product_id') is distinct from 'string' then
      raise exception 'Barang wajib dipilih pada setiap baris.' using errcode = 'SK002';
    end if;
    begin
      v_product := (v_elem ->> 'product_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'Barang tidak dikenali.' using errcode = 'SK002';
    end;

    if jsonb_typeof(v_elem -> 'qty') is distinct from 'number' then
      raise exception 'Jumlah harus bilangan bulat lebih dari 0.' using errcode = 'SK002';
    end if;
    v_qty := (v_elem ->> 'qty')::numeric;
    if v_qty <> trunc(v_qty) or v_qty <= 0 or v_qty > 2147483647 then
      raise exception 'Jumlah harus bilangan bulat lebih dari 0.' using errcode = 'SK002';
    end if;

    if coalesce(jsonb_typeof(v_elem -> 'unit_price'), 'null') = 'null' then
      v_price := 0;
    elsif jsonb_typeof(v_elem -> 'unit_price') <> 'number' then
      raise exception 'Harga harus bilangan bulat 0 atau lebih.' using errcode = 'SK002';
    else
      v_price := (v_elem ->> 'unit_price')::numeric;
      if v_price <> trunc(v_price) or v_price < 0 or v_price > 999999999999999 then
        raise exception 'Harga harus bilangan bulat 0 atau lebih.' using errcode = 'SK002';
      end if;
    end if;

    if v_product = any (v_new_ids) then
      raise exception 'Barang yang sama tidak boleh muncul dua kali dalam satu transaksi.'
        using errcode = 'SK002';
    end if;

    v_new_ids := v_new_ids || v_product;
    v_qtys := v_qtys || v_qty::integer;
    v_prices := v_prices || v_price::bigint;
  end loop;

  -- Edit: lock the transaction row first, then read its current items.
  if p_id is not null then
    select * into v_trx from public.transactions where id = p_id for update;
    if not found then
      raise exception 'Transaksi tidak ditemukan.' using errcode = 'SK003';
    end if;
    if v_trx.deleted_at is not null then
      raise exception 'Transaksi yang sudah dihapus tidak bisa diubah.' using errcode = 'SK002';
    end if;
    v_before := public.transaction_snapshot(p_id);
    select coalesce(array_agg(product_id), '{}') into v_old_ids
    from public.transaction_items where transaction_id = p_id;
  end if;

  -- Lock every affected product (old and new) in a fixed order, so two
  -- concurrent saves on the same product run one after the other and the
  -- second one sees the first one's rows when it checks the balance.
  perform 1
  from public.products
  where id = any (v_old_ids || v_new_ids)
  order by id
  for update;

  select count(*) into v_missing
  from unnest(v_new_ids) as n(id)
  where not exists (select 1 from public.products p where p.id = n.id);
  if v_missing > 0 then
    raise exception 'Barang tidak ditemukan.' using errcode = 'SK003';
  end if;

  -- Inactive products cannot be added; they may stay on a transaction
  -- that already had them.
  select string_agg(p.code, ', ' order by p.code) into v_inactive
  from public.products p
  where p.id = any (v_new_ids)
    and not p.is_active
    and not (p.id = any (v_old_ids));
  if v_inactive is not null then
    raise exception 'Barang % sudah nonaktif dan tidak bisa dipakai di transaksi.', v_inactive
      using errcode = 'SK002';
  end if;

  if p_id is null then
    insert into public.transactions (type, trx_date, party_name, note, created_by)
    values (p_type, p_trx_date, public.clean_text(p_party_name), public.clean_text(p_note), v_user)
    returning id into v_id;
  else
    v_id := p_id;
    update public.transactions
    set type = p_type,
        trx_date = p_trx_date,
        party_name = public.clean_text(p_party_name),
        note = public.clean_text(p_note),
        updated_at = now()
    where id = v_id;
    delete from public.transaction_items where transaction_id = v_id;
  end if;

  insert into public.transaction_items (transaction_id, product_id, qty, unit_price)
  select v_id, n.product_id, n.qty, n.unit_price
  from unnest(v_new_ids, v_qtys, v_prices) as n(product_id, qty, unit_price);

  perform public.assert_stock_non_negative(v_old_ids || v_new_ids);

  insert into public.audit_log (entity, entity_id, action, changed_by, before, after)
  values (
    'transaction',
    v_id,
    case when p_id is null then 'create' else 'update' end,
    v_user,
    v_before,
    public.transaction_snapshot(v_id)
  );

  return v_id;
end;
$$;

-- Soft delete: the transaction stops counting toward stock but stays stored.
create function public.delete_transaction(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_trx public.transactions;
  v_before jsonb;
  v_product_ids uuid[];
begin
  select * into v_trx from public.transactions where id = p_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'SK003';
  end if;
  if v_trx.deleted_at is not null then
    raise exception 'Transaksi ini sudah dihapus.' using errcode = 'SK002';
  end if;

  v_before := public.transaction_snapshot(p_id);
  select coalesce(array_agg(product_id), '{}') into v_product_ids
  from public.transaction_items where transaction_id = p_id;

  perform 1 from public.products where id = any (v_product_ids) order by id for update;

  update public.transactions
  set deleted_at = now(), deleted_by = v_user
  where id = p_id;

  perform public.assert_stock_non_negative(v_product_ids);

  insert into public.audit_log (entity, entity_id, action, changed_by, before, after)
  values ('transaction', p_id, 'delete', v_user, v_before, public.transaction_snapshot(p_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------

-- Create (p_id null) or edit (p_id given) a product. Deactivate with p_is_active = false.
create function public.save_product(
  p_code text,
  p_name text,
  p_model_type text default null,
  p_is_active boolean default true,
  p_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_id uuid;
  v_before jsonb;
  v_code text := public.clean_text(p_code);
  v_name text := public.clean_text(p_name);
begin
  if v_code is null then
    raise exception 'Kode barang wajib diisi.' using errcode = 'SK002';
  end if;
  if v_name is null then
    raise exception 'Nama barang wajib diisi.' using errcode = 'SK002';
  end if;

  if exists (
    select 1 from public.products
    where lower(code) = lower(v_code) and id is distinct from p_id
  ) then
    raise exception 'Kode barang % sudah dipakai barang lain.', v_code using errcode = 'SK002';
  end if;

  if p_id is null then
    insert into public.products (code, name, model_type, is_active)
    values (v_code, v_name, public.clean_text(p_model_type), coalesce(p_is_active, true))
    returning id into v_id;
  else
    perform 1 from public.products where id = p_id for update;
    if not found then
      raise exception 'Barang tidak ditemukan.' using errcode = 'SK003';
    end if;
    v_before := public.product_snapshot(p_id);
    v_id := p_id;
    update public.products
    set code = v_code,
        name = v_name,
        model_type = public.clean_text(p_model_type),
        is_active = coalesce(p_is_active, true)
    where id = v_id;
  end if;

  insert into public.audit_log (entity, entity_id, action, changed_by, before, after)
  values (
    'product',
    v_id,
    case when p_id is null then 'create' else 'update' end,
    v_user,
    v_before,
    public.product_snapshot(v_id)
  );

  return v_id;
exception
  when unique_violation then
    raise exception 'Kode barang % sudah dipakai barang lain.', v_code using errcode = 'SK002';
end;
$$;

-- Rule 7: a product with any transaction (deleted ones included) can only be
-- deactivated, never deleted.
create function public.delete_product(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_before jsonb;
  v_code text;
begin
  select code into v_code from public.products where id = p_id for update;
  if not found then
    raise exception 'Barang tidak ditemukan.' using errcode = 'SK003';
  end if;

  if exists (select 1 from public.transaction_items where product_id = p_id) then
    raise exception 'Barang % sudah punya transaksi sehingga tidak bisa dihapus. Nonaktifkan saja.', v_code
      using errcode = 'SK002';
  end if;

  v_before := public.product_snapshot(p_id);
  delete from public.products where id = p_id;

  insert into public.audit_log (entity, entity_id, action, changed_by, before, after)
  values ('product', p_id, 'delete', v_user, v_before, null);
end;
$$;
