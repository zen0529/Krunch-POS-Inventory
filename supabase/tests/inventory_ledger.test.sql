begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) values
 ('31000000-0000-0000-0000-000000000001','inventory-owner@example.invalid',now()),
 ('31000000-0000-0000-0000-000000000002','inventory-cashier@example.invalid',now());
insert into profiles(id,display_name) values
 ('31000000-0000-0000-0000-000000000001','Inventory owner'),
 ('31000000-0000-0000-0000-000000000002','Inventory cashier');
insert into stores(id,name) values ('32000000-0000-0000-0000-000000000001','Inventory test'),('32000000-0000-0000-0000-000000000002','Other store');
insert into store_memberships(store_id,user_id,role) values
 ('32000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000001','owner'),
 ('32000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-000000000002','cashier');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"31000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select lives_ok($$select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000001',
 '{"name":"Chicken","sku":"CHICKEN","type":"raw","baseUnit":"g","reorderPoint":"500","active":true,"conversions":[{"label":"kg","factor":"1000"}]}')$$,'owner creates measured item');
select is((select count(*) from inventory_balances),1::bigint,'balance created with item');
select lives_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000001',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"opening","quantity":"1000","value":"200.00","reason":"Known opening","zeroAcknowledged":false}')$$,'opening received');
select lives_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000001',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"opening","quantity":"1000","value":"200.00","reason":"Known opening","zeroAcknowledged":false}')$$,'identical replay returns result');
select is((select count(*) from inventory_movements),1::bigint,'replay has one movement');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000001',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"opening","quantity":"2000","value":"200.00","reason":"Known opening","zeroAcknowledged":false}')$$,'P0001','IDEMPOTENCY_CONFLICT','changed payload rejected');
select lives_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000002',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"adjustment_in","quantity":"1000","value":"240.00","reason":"Known receipt","zeroAcknowledged":false}')$$,'second receipt');
select is((select qty from inventory_balances),2000::numeric,'normalized quantity');
select is((select inventory_value from inventory_balances),440::numeric,'receipt value');
select is((select last_known_unit_cost from inventory_balances),0.22::numeric,'weighted cost');
select lives_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000003',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"wastage","quantity":"150","value":"","reason":"Spoilage","zeroAcknowledged":false}')$$,'waste issues at WAC');
select is((select inventory_value from inventory_balances),407::numeric,'waste costs 33 PHP');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000004',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"wastage","quantity":"2000","reason":"Too much"}')$$,'P0001','INSUFFICIENT_STOCK','cannot issue unavailable stock');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000002','34000000-0000-0000-0000-000000000005','{}')$$,'42501','OWNER_REQUIRED','cross-store command denied');
select throws_ok($$update inventory_balances set qty=999$$,'42501','permission denied for table inventory_balances','direct balance write denied');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000006',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"wastage","quantity":"NaN","reason":"Invalid"}')$$,'22023','INVALID_QUANTITY','NaN rejected');
select throws_ok($$select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000001',
 '{"name":"Chicken","sku":"CHICKEN","type":"raw","baseUnit":"mL","reorderPoint":"0","active":true,"conversions":[]}')$$,'P0001','BASE_UNIT_LOCKED','posted unit immutable');
select lives_ok($$select start_stock_count('32000000-0000-0000-0000-000000000001','35000000-0000-0000-0000-000000000001',array['33000000-0000-0000-0000-000000000001'::uuid],'Physical count')$$,'capture count snapshot');
select lives_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000007',
 '{"itemId":"33000000-0000-0000-0000-000000000001","kind":"adjustment_out","quantity":"1","reason":"Intervening issue"}')$$,'intervening issue');
select throws_ok($$select post_stock_count('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000008','35000000-0000-0000-0000-000000000001',
 '[{"itemId":"33000000-0000-0000-0000-000000000001","quantity":"1849","value":"0"}]')$$,'P0001','STALE_COUNT','stale count rejected');
select lives_ok($$select start_stock_count('32000000-0000-0000-0000-000000000001','35000000-0000-0000-0000-000000000002',array['33000000-0000-0000-0000-000000000001'::uuid],'Recount')$$,'fresh snapshot');
select lives_ok($$select post_stock_count('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000009','35000000-0000-0000-0000-000000000002',
 '[{"itemId":"33000000-0000-0000-0000-000000000001","quantity":"0","value":"0"}]')$$,'count clears remaining quantity');
select is((select inventory_value from inventory_balances),0::numeric,'zero stock has no residual value');
select ok((select b.qty=coalesce(sum(m.signed_qty),0) and b.inventory_value=coalesce(sum(m.signed_value),0)
 from inventory_balances b left join inventory_movements m using(store_id,item_id) group by b.qty,b.inventory_value),'ledger reconciles exactly');
select ok((select count(*) from audit_logs where action='post_stock')=4,'each confirmed stock command is audited once');
select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000002','{"name":"Unposted item","sku":"UNIT-COUNT","type":"raw","baseUnit":"g","reorderPoint":"0","active":true,"conversions":[]}');
select start_stock_count('32000000-0000-0000-0000-000000000001','35000000-0000-0000-0000-000000000003',array['33000000-0000-0000-0000-000000000002'::uuid],'Unit-change count');
select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000002','{"name":"Unposted item","sku":"UNIT-COUNT","type":"raw","baseUnit":"mL","reorderPoint":"0","active":true,"conversions":[]}');
select throws_ok($$select post_stock_count('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000010','35000000-0000-0000-0000-000000000003','[{"itemId":"33000000-0000-0000-0000-000000000002","quantity":"100","value":"1"}]')$$,'P0001','STALE_COUNT','base-unit changes invalidate count snapshots');
select is((select qty from inventory_balances where item_id='33000000-0000-0000-0000-000000000002'),0::numeric,'stale unit count rolls back all stock effects');
select is(jsonb_typeof(export_inventory_movements('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000001')->0->'signed_value'),'string','CSV snapshot retains exact decimal values');
select throws_ok($$select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000003','{"name":"Bad conversion","sku":"BAD","type":"raw","baseUnit":"g","reorderPoint":"0","active":true,"conversions":[{"label":"L","factor":"1000"}]}')$$,'22023','INVALID_CONVERSION','mass/volume conversion rejected');
select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000003','{"name":"Fractional cost pieces","sku":"PIECES","type":"packaging","baseUnit":"pcs","reorderPoint":"0","active":true,"conversions":[{"label":"pack","factor":"10"}]}');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000011','{"itemId":"33000000-0000-0000-0000-000000000003","kind":"opening","quantity":"1.5","value":"1","reason":"Indivisible"}')$$,'22023','INVALID_QUANTITY','fractional indivisible pieces rejected');
select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000012','{"itemId":"33000000-0000-0000-0000-000000000003","kind":"opening","quantity":"3","value":"0.01","reason":"Fractional WAC fixture"}');
select throws_ok($$select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000003','{"name":"Fractional cost pieces","sku":"PIECES","type":"packaging","baseUnit":"pcs","reorderPoint":"0","active":false,"conversions":[]}')$$,'P0001','STOCK_REMAINS','cannot archive stock on hand');
select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000013','{"itemId":"33000000-0000-0000-0000-000000000003","kind":"wastage","quantity":"1","reason":"Fractional issue"}');
select post_stock('32000000-0000-0000-0000-000000000001','34000000-0000-0000-0000-000000000014','{"itemId":"33000000-0000-0000-0000-000000000003","kind":"wastage","quantity":"2","reason":"Final fractional issue"}');
select is((select inventory_value from inventory_balances where item_id='33000000-0000-0000-0000-000000000003'),0::numeric,'fractional unit costs clear exactly at zero stock');
select lives_ok($$select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000003','{"name":"Fractional cost pieces","sku":"PIECES","type":"packaging","baseUnit":"pcs","reorderPoint":"0","active":false,"conversions":[]}')$$,'zero-stock item can be archived');
select save_inventory_item('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000004','{"name":"Export fixture","sku":"EXPORT","type":"raw","baseUnit":"g","reorderPoint":"0","active":true,"conversions":[]}');
select post_stock('32000000-0000-0000-0000-000000000001',gen_random_uuid(),'{"itemId":"33000000-0000-0000-0000-000000000004","kind":"opening","quantity":"30","value":"30","reason":"Export fixture"}');
do $$ begin for n in 1..21 loop perform post_stock('32000000-0000-0000-0000-000000000001',gen_random_uuid(),'{"itemId":"33000000-0000-0000-0000-000000000004","kind":"wastage","quantity":"1","reason":"Export fixture"}'); end loop; end $$;
select is(jsonb_array_length(export_inventory_movements('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000004')),22,'export includes all movements beyond the displayed page');
select set_config('request.jwt.claims','{"sub":"31000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select is((select count(*) from inventory_balances),0::bigint,'cashier cannot read valuation');
select is((select count(*) from inventory_items),0::bigint,'cashier cannot read management inventory');
select is(export_inventory_movements('32000000-0000-0000-0000-000000000001','33000000-0000-0000-0000-000000000001'),'[]'::jsonb,'cashier cannot export inventory values');
select throws_ok($$select post_stock('32000000-0000-0000-0000-000000000001',gen_random_uuid(),'{}')$$,'42501','OWNER_REQUIRED','cashier cannot issue stock');
reset role;
select throws_ok($$update inventory_movements set reason='rewrite'$$,'P0001','IMMUTABLE_HISTORY','posted ledger is immutable');
select * from finish();
rollback;

