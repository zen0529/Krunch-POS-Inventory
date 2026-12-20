create or replace function public.post_expense(p_store_id uuid,p_key uuid,p_expense_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; category public.expense_categories; amount bigint; paid timestamptz; shift_id uuid; shift public.register_shifts; receipt text:=p_input->>'receiptPath'; number bigint;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_expense',p_key,jsonb_build_object('id',p_expense_id,'input',p_input));
  if r is not null then return r; end if;
  if (p_input->>'confirmed')::boolean is distinct from true then raise exception using errcode='22023',message='ACTUAL_EXPENSE_REQUIRED'; end if;
  amount:=(private.money(p_input->>'amount')*100)::bigint;
  paid:=case when p_input->>'paidAt'='now' then clock_timestamp() else (p_input->>'paidAt')::timestamptz end;
  if amount<=0 or paid is null or not isfinite(paid) or paid>clock_timestamp()+interval '1 minute' or (p_input->>'classification') is null or p_input->>'classification' not in ('operating','capital') or (p_input->>'method') is null or p_input->>'method' not in ('Cash','GCash','Other') then raise exception using errcode='22023',message='INVALID_EXPENSE'; end if;
  select * into category from public.expense_categories where store_id=p_store_id and id=(p_input->>'categoryId')::uuid for share;
  if not found or not category.active then raise exception using errcode='22023',message='EXPENSE_CATEGORY_NOT_ACTIVE'; end if;
  shift_id:=nullif(p_input->>'shiftId','')::uuid;
  if shift_id is not null then
    select * into shift from public.register_shifts where store_id=p_store_id and id=shift_id for update;
    if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
    if p_input->>'method'<>'Cash' or paid<shift.opened_at then raise exception using errcode='22023',message='INVALID_EXPENSE_SHIFT'; end if;
  end if;
  if receipt is null or (receipt<>'' and (receipt !~ ('^'||p_store_id::text||'/'||p_expense_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$') or not exists(select 1 from storage.objects where bucket_id='expense-receipts' and name=receipt and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp','application/pdf')))) then raise exception using errcode='22023',message='INVALID_EXPENSE_RECEIPT'; end if;
  insert into public.expenses(id,store_id,category_id,category_name_snapshot,classification,description,amount_minor,payment_method,paid_at,notes,receipt_path,register_shift_id,actor)
    values(p_expense_id,p_store_id,category.id,category.name,p_input->>'classification',btrim(p_input->>'description'),amount,p_input->>'method',paid,p_input->>'notes',receipt,shift_id,auth.uid()) returning expense_no into number;
  if shift_id is not null then perform private.append_register_movement(p_store_id,shift_id,'expense',-amount,'expense',p_expense_id,'Actual drawer expense: '||(p_input->>'description')); end if;
  return private.finish_request(p_store_id,'post_expense',p_key,jsonb_build_object('id',p_expense_id,'number',number,'amountMinor',amount),'expense',p_expense_id,'Record actual expense');
exception when invalid_text_representation or datetime_field_overflow then raise exception using errcode='22023',message='INVALID_EXPENSE';
end $$;
