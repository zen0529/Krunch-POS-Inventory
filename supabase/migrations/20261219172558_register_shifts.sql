create table public.register_shifts (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  cashier_id uuid not null,
  document_no bigint generated always as identity,
  opening_minor bigint not null check(opening_minor between 0 and 99999999999999),
  opened_at timestamptz not null default now(),
  status text not null default 'open' check(status in ('open','closed')),
  closed_at timestamptz,
  expected_minor bigint check(expected_minor between 0 and 9007199254740991),
  counted_minor bigint check(counted_minor between 0 and 99999999999999),
  difference_minor bigint generated always as (counted_minor-expected_minor) stored,
  discrepancy_note text check(length(discrepancy_note)<=1000),
  unique(store_id,id),
  foreign key(store_id,cashier_id) references public.store_memberships(store_id,user_id),
  check((status='open' and closed_at is null and expected_minor is null and counted_minor is null and discrepancy_note is null) or (status='closed' and closed_at is not null and expected_minor is not null and counted_minor is not null and discrepancy_note is not null and (counted_minor=expected_minor or length(btrim(discrepancy_note))>0)))
);
create unique index register_one_open on public.register_shifts(store_id,cashier_id) where status='open';
create index register_shifts_cashier on public.register_shifts(store_id,cashier_id,opened_at desc);
create table public.register_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  shift_id uuid not null,
  kind text not null check(kind in ('cash_sale','cash_refund','pay_in','pay_out','expense','expense_reversal')),
  amount_minor bigint not null check(amount_minor<>0 and abs(amount_minor)<=99999999999999),
  reference_type text not null check(length(reference_type) between 1 and 60),
  reference_id uuid not null,
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  posted_at timestamptz not null default now(),
  foreign key(store_id,shift_id) references public.register_shifts(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id),
  check((kind in ('cash_sale','pay_in','expense_reversal') and amount_minor>0) or (kind in ('cash_refund','pay_out','expense') and amount_minor<0))
);
create index register_movements_shift on public.register_movements(store_id,shift_id,posted_at,id);
create index register_movements_actor on public.register_movements(store_id,actor);
create function private.require_member(p_store uuid) returns text
language plpgsql security definer set search_path='' as $$
declare result text;
begin
  select role into result from public.store_memberships where store_id=p_store and user_id=auth.uid() and active for share;
  if not found then raise exception using errcode='42501',message='STORE_ACCESS_REQUIRED'; end if;
  return result;
end $$;
create function private.protect_shift_history() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' or old.status='closed' or new.status<>'closed' or (to_jsonb(new)-array['status','closed_at','expected_minor','counted_minor','difference_minor','discrepancy_note']) is distinct from (to_jsonb(old)-array['status','closed_at','expected_minor','counted_minor','difference_minor','discrepancy_note']) then raise exception 'IMMUTABLE_SHIFT'; end if;
  return new;
end $$;
create trigger shift_history_guard before update or delete on public.register_shifts for each row execute function private.protect_shift_history();
create trigger shift_no_truncate before truncate on public.register_shifts for each statement execute function private.reject_history_change();
create trigger register_immutable before update or delete on public.register_movements for each row execute function private.reject_history_change();
create trigger register_no_truncate before truncate on public.register_movements for each statement execute function private.reject_history_change();
alter table public.register_shifts enable row level security;
alter table public.register_movements enable row level security;
revoke all on public.register_shifts,public.register_movements from public,anon,authenticated;
grant select on public.register_shifts,public.register_movements to authenticated;
create policy shift_read on public.register_shifts for select to authenticated
using(private.store_role(store_id)='owner' or (private.store_role(store_id)='cashier' and cashier_id=(select auth.uid())));
create policy movement_read on public.register_movements for select to authenticated
using(exists(select 1 from public.register_shifts s where s.store_id=register_movements.store_id and s.id=register_movements.shift_id));
create view public.register_summary with(security_invoker=true) as
select s.*,coalesce(s.expected_minor,s.opening_minor+coalesce(m.net,0))::bigint as current_expected_minor,
  coalesce(m.cash_sales,0)::bigint as cash_sales_minor,coalesce(m.cash_refunds,0)::bigint as cash_refunds_minor,
  coalesce(m.pay_ins,0)::bigint as pay_ins_minor,coalesce(m.pay_outs,0)::bigint as pay_outs_minor
from public.register_shifts s left join lateral (
  select sum(amount_minor) as net,
    sum(amount_minor) filter(where kind='cash_sale') as cash_sales,
    sum(-amount_minor) filter(where kind='cash_refund') as cash_refunds,
    sum(amount_minor) filter(where kind in ('pay_in','expense_reversal')) as pay_ins,
    sum(-amount_minor) filter(where kind in ('pay_out','expense')) as pay_outs
  from public.register_movements where store_id=s.store_id and shift_id=s.id
) m on true;
revoke all on public.register_summary from public,anon,authenticated;
grant select on public.register_summary to authenticated;

create function private.append_register_movement(p_store uuid,p_shift uuid,p_kind text,p_amount bigint,p_ref_type text,p_ref uuid,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare shift public.register_shifts; expected numeric; movement uuid;
begin
  select * into shift from public.register_shifts where store_id=p_store and id=p_shift for update;
  if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
  select shift.opening_minor+coalesce(sum(amount_minor),0)+p_amount into expected from public.register_movements where store_id=p_store and shift_id=p_shift;
  if expected<0 then raise exception 'INSUFFICIENT_DRAWER_CASH'; end if;
  if expected>9007199254740991 then raise exception 'DRAWER_AMOUNT_LIMIT'; end if;
  insert into public.register_movements(store_id,shift_id,kind,amount_minor,reference_type,reference_id,reason,actor)
    values(p_store,p_shift,p_kind,p_amount,p_ref_type,p_ref,p_reason,auth.uid()) returning id into movement;
  return movement;
end $$;
create function public.open_shift(p_store_id uuid,p_key uuid,p_opening text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; opening bigint; shift uuid:=gen_random_uuid(); number bigint;
begin
  perform private.require_member(p_store_id);
  r:=private.claim_request(p_store_id,'open_shift',p_key,jsonb_build_object('opening',p_opening));
  if r is not null then return r; end if;
  opening:=(private.money(p_opening)*100)::bigint;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||auth.uid()::text||'shift',0));
  if exists(select 1 from public.register_shifts where store_id=p_store_id and cashier_id=auth.uid() and status='open') then raise exception 'SHIFT_ALREADY_OPEN'; end if;
  insert into public.register_shifts(id,store_id,cashier_id,opening_minor) values(shift,p_store_id,auth.uid(),opening) returning document_no into number;
  return private.finish_request(p_store_id,'open_shift',p_key,jsonb_build_object('id',shift,'number',number,'openingMinor',opening),'register_shift',shift,'Open counted drawer');
end $$;
create function public.post_register_movement(p_store_id uuid,p_key uuid,p_shift_id uuid,p_kind text,p_amount text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; amount bigint; movement uuid;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_register_movement',p_key,jsonb_build_object('shift',p_shift_id,'kind',p_kind,'amount',p_amount,'reason',p_reason));
  if r is not null then return r; end if;
  amount:=(private.money(p_amount)*100)::bigint;
  if amount<=0 or p_kind is null or p_kind not in ('pay_in','pay_out') or p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='INVALID_REGISTER_MOVEMENT'; end if;
  if p_kind='pay_out' then amount:=-amount; end if;
  movement:=private.append_register_movement(p_store_id,p_shift_id,p_kind,amount,'manual',p_key,btrim(p_reason));
  return private.finish_request(p_store_id,'post_register_movement',p_key,jsonb_build_object('id',movement,'amountMinor',amount),'register_movement',movement,p_reason);
end $$;
create function public.close_shift(p_store_id uuid,p_key uuid,p_shift_id uuid,p_counted text,p_note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; shift public.register_shifts; expected bigint; counted bigint;
begin
  perform private.require_member(p_store_id);
  r:=private.claim_request(p_store_id,'close_shift',p_key,jsonb_build_object('shift',p_shift_id,'counted',p_counted,'note',p_note));
  if r is not null then return r; end if;
  select * into shift from public.register_shifts where store_id=p_store_id and id=p_shift_id for update;
  if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
  if shift.cashier_id<>auth.uid() then raise exception using errcode='42501',message='OWN_SHIFT_REQUIRED'; end if;
  counted:=(private.money(p_counted)*100)::bigint;
  select shift.opening_minor+coalesce(sum(amount_minor),0) into expected from public.register_movements where store_id=p_store_id and shift_id=p_shift_id;
  if p_note is null or length(p_note)>1000 or (counted<>expected and length(btrim(p_note))=0) then raise exception using errcode='22023',message='DISCREPANCY_NOTE_REQUIRED'; end if;
  update public.register_shifts set status='closed',closed_at=clock_timestamp(),expected_minor=expected,counted_minor=counted,discrepancy_note=btrim(p_note) where id=p_shift_id;
  return private.finish_request(p_store_id,'close_shift',p_key,jsonb_build_object('id',p_shift_id,'expectedMinor',expected,'countedMinor',counted,'differenceMinor',counted-expected),'register_shift',p_shift_id,'Close counted drawer');
end $$;
revoke all on function private.require_member(uuid),private.protect_shift_history(),private.append_register_movement(uuid,uuid,text,bigint,text,uuid,text) from public,anon,authenticated;
revoke all on function public.open_shift(uuid,uuid,text),public.post_register_movement(uuid,uuid,uuid,text,text,text),public.close_shift(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.open_shift(uuid,uuid,text),public.post_register_movement(uuid,uuid,uuid,text,text,text),public.close_shift(uuid,uuid,uuid,text,text) to authenticated;
