-- Row Level Security and privileges.
-- Signed-in users may read everything. Nobody writes to the tables directly:
-- writes go only through the security definer functions, which the
-- authenticated role may execute. The audit log is read-only for everyone.

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
alter table public.audit_log enable row level security;

create policy "Signed-in users can read profiles"
  on public.profiles for select to authenticated using (true);
create policy "Signed-in users can read products"
  on public.products for select to authenticated using (true);
create policy "Signed-in users can read transactions"
  on public.transactions for select to authenticated using (true);
create policy "Signed-in users can read transaction items"
  on public.transaction_items for select to authenticated using (true);
create policy "Signed-in users can read the audit log"
  on public.audit_log for select to authenticated using (true);

-- Supabase grants every privilege on new public tables to anon and
-- authenticated by default. Take that back: RLS is the second wall, the
-- privileges are the first.
revoke all on public.profiles, public.products, public.transactions,
  public.transaction_items, public.audit_log, public.stock_current
  from anon, authenticated;
grant select on public.profiles, public.products, public.transactions,
  public.transaction_items, public.audit_log, public.stock_current
  to authenticated;

-- Functions are executable by PUBLIC by default. Close all of them, then
-- open only the API to signed-in users.
revoke execute on function
  public.handle_new_user(),
  public.trx_sign(public.trx_type),
  public.trx_day_order(public.trx_type),
  public.stock_card(uuid, boolean),
  public.require_user(),
  public.format_date_id(date),
  public.clean_text(text),
  public.assert_stock_non_negative(uuid[]),
  public.transaction_snapshot(uuid),
  public.product_snapshot(uuid),
  public.save_transaction(public.trx_type, date, jsonb, text, text, uuid),
  public.delete_transaction(uuid),
  public.save_product(text, text, text, boolean, uuid),
  public.delete_product(uuid)
  from public, anon, authenticated;

-- Read helpers used by the stock view and the stock card (security invoker:
-- they still only see what RLS lets the caller see).
grant execute on function
  public.trx_sign(public.trx_type),
  public.trx_day_order(public.trx_type),
  public.stock_card(uuid, boolean)
  to authenticated;

-- Write API.
grant execute on function
  public.save_transaction(public.trx_type, date, jsonb, text, text, uuid),
  public.delete_transaction(uuid),
  public.save_product(text, text, text, boolean, uuid),
  public.delete_product(uuid)
  to authenticated;
