-- Core schema for the furniture stock app.
-- Stock is never stored: it is always derived from transactions (see stock views).

create type public.trx_type as enum ('stok_awal', 'masuk', 'keluar');

create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text not null
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (btrim(code) <> ''),   -- Napolly standard code
  name text not null check (btrim(name) <> ''),
  model_type text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Codes are unique regardless of letter case (LMR-120 = lmr-120).
create unique index products_code_lower_key on public.products (lower(code));

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type public.trx_type not null,
  trx_date date not null,
  party_name text,                       -- supplier (masuk) or buyer (keluar)
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint transactions_deleted_consistent
    check ((deleted_at is null) = (deleted_by is null))
);

create index transactions_trx_date_idx on public.transactions (trx_date);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id),
  product_id uuid not null references public.products (id),
  qty integer not null check (qty > 0),
  unit_price bigint not null default 0 check (unit_price >= 0),
  unique (transaction_id, product_id)
);

create index transaction_items_product_id_idx on public.transaction_items (product_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  entity text not null check (entity in ('transaction', 'product')),
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete')),
  changed_by uuid not null references auth.users (id),
  changed_at timestamptz not null default now(),
  before jsonb,
  after jsonb
);

create index audit_log_entity_idx on public.audit_log (entity, entity_id);
create index audit_log_changed_at_idx on public.audit_log (changed_at desc);

-- Every new auth user gets a profile. display_name comes from the user
-- metadata set when the owner creates the account, else the email's local part.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'Pengguna'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
