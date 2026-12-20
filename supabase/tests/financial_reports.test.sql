begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email) values('a1000000-0000-0000-0000-000000000001','finance-owner@example.invalid'),('a1000000-0000-0000-0000-000000000002','finance-cashier@example.invalid');
insert into profiles(id,display_name) values('a1000000-0000-0000-0000-000000000001','Finance owner'),('a1000000-0000-0000-0000-000000000002','Finance cashier');
insert into stores(id,name) values('a2000000-0000-0000-0000-000000000001','Mandatory financial fixture');
insert into store_memberships(store_id,user_id,role) values('a2000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','owner'),('a2000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','cashier');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select save_inventory_item('a2000000-0000-0000-0000-000000000001','a4000000-0000-0000-0000-000000000001','{"name":"Chicken","sku":"CHICKEN","type":"raw","baseUnit":"g","reorderPoint":"500","active":true,"conversions":[]}');
select save_inventory_item('a2000000-0000-0000-0000-000000000001','a4000000-0000-0000-0000-000000000002','{"name":"Packaging","sku":"PACK","type":"packaging","baseUnit":"pcs","reorderPoint":"10","active":true,"conversions":[]}');
select save_supplier('a2000000-0000-0000-0000-000000000001','a3000000-0000-0000-0000-000000000001','{"name":"Fixture supplier","contact":"","phone":"","email":"","address":"","notes":"","active":true}');
select save_purchase('a2000000-0000-0000-0000-000000000001','a5000000-0000-0000-0000-000000000001',0,jsonb_build_object('supplierId','a3000000-0000-0000-0000-000000000001','reference','Initial receipt','receiptDate',current_date,'notes','','lines','[{"itemId":"a4000000-0000-0000-0000-000000000001","quantity":"1000","unit":"g","cost":"200"},{"itemId":"a4000000-0000-0000-0000-000000000002","quantity":"50","unit":"pcs","cost":"50"}]'::jsonb));
select post_purchase('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a5000000-0000-0000-0000-000000000001',1,'250','Cash');
select save_purchase('a2000000-0000-0000-0000-000000000001','a5000000-0000-0000-0000-000000000002',0,jsonb_build_object('supplierId','a3000000-0000-0000-0000-000000000001','reference','Second receipt','receiptDate',current_date,'notes','','lines','[{"itemId":"a4000000-0000-0000-0000-000000000001","quantity":"1000","unit":"g","cost":"240"}]'::jsonb));
select post_purchase('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a5000000-0000-0000-0000-000000000002',1,'240','Cash');
select save_category('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a6000000-0000-0000-0000-000000000001',0,'{"name":"Meals","active":true}');
select save_product('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a6000000-0000-0000-0000-000000000002',0,'{"categoryId":"a6000000-0000-0000-0000-000000000001","name":"Chicken meal","description":"","imagePath":"","active":true}');
select save_variant('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a6000000-0000-0000-0000-000000000003',0,'{"productId":"a6000000-0000-0000-0000-000000000002","name":"Meal","sku":"MEAL","flavor":"Soy garlic","portionSize":"150g","price":"100","active":true}');
select save_recipe('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a7000000-0000-0000-0000-000000000001',0,'{"kind":"sale","targetId":"a6000000-0000-0000-0000-000000000003","name":"Meal","yield":"1","lines":[{"itemId":"a4000000-0000-0000-0000-000000000001","quantity":"150","unit":"g"},{"itemId":"a4000000-0000-0000-0000-000000000002","quantity":"1","unit":"pcs"}]}');
select activate_recipe('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a7000000-0000-0000-0000-000000000001',1);
select open_shift('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'500');
select post_checkout('a2000000-0000-0000-0000-000000000001','a8000000-0000-0000-0000-000000000001',jsonb_build_object('shiftId',(select id from register_shifts),'orderType','pickup','notes','Cash fixture','discount','0','payment','{"method":"Cash","tendered":"250","reference":"","received":true}'::jsonb,'lines','[{"variantId":"a6000000-0000-0000-0000-000000000003","quantity":2,"priceMinor":10000,"recipeId":"a7000000-0000-0000-0000-000000000001"}]'::jsonb));
select post_checkout('a2000000-0000-0000-0000-000000000001','a8000000-0000-0000-0000-000000000002',jsonb_build_object('shiftId',(select id from register_shifts),'orderType','pickup','notes','GCash fixture','discount','0','payment','{"method":"GCash","tendered":"0","reference":"Manually confirmed","received":true}'::jsonb,'lines','[{"variantId":"a6000000-0000-0000-0000-000000000003","quantity":1,"priceMinor":10000,"recipeId":"a7000000-0000-0000-0000-000000000001"}]'::jsonb));
select post_expense('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a9000000-0000-0000-0000-000000000001',jsonb_build_object('categoryId',(select id from expense_categories where name='Electricity'),'classification','operating','description','Actual outside-drawer expense','amount','20','method','Cash','paidAt','now','notes','','receiptPath','','confirmed',true,'shiftId',null));
select post_order_refund('a2000000-0000-0000-0000-000000000001','a8000000-0000-0000-0000-000000000003',(select id from orders where notes='Cash fixture'),'50','Actual partial refund',true,(select id from register_shifts));
select close_shift('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),(select id from register_shifts),'645','Five pesos short');
create temporary table fixture_report as select report_data('a2000000-0000-0000-0000-000000000001','profit',(now() at time zone 'Asia/Manila')::date,(now() at time zone 'Asia/Manila')::date) as result;
select is((select (result->'summary'->>'gross_sales')::numeric from fixture_report),300::numeric,'gross sales 300');
select is((select (result->'summary'->>'refunds')::numeric from fixture_report),50::numeric,'refunds 50');
select is((select (result->'summary'->>'net_sales')::numeric from fixture_report),250::numeric,'net sales 250');
select is((select (result->'summary'->>'cogs')::numeric from fixture_report),102::numeric,'historical COGS remains 102');
select is((select (result->'summary'->>'gross_profit')::numeric from fixture_report),148::numeric,'gross profit 148');
select is((select (result->'summary'->>'operating_expenses')::numeric from fixture_report),20::numeric,'actual operating expense 20');
select is((select (result->'summary'->>'net_operating_profit')::numeric from fixture_report),128::numeric,'net operating profit 128 excludes purchase spending and drawer discrepancy');
select is((select (result->'summary'->>'purchase_received')::numeric from fixture_report),490::numeric,'posted receipt value 490');
select is((select (result->'summary'->>'purchase_spending')::numeric from fixture_report),490::numeric,'actual supplier spending remains 490');
select is((select (result->'summary'->>'inventory_value')::numeric from fixture_report),388::numeric,'remaining inventory value 388');
select is((select (result->'summary'->>'net_cash_flow')::numeric from fixture_report),-260::numeric,'cash flow includes actual outflows without double-counting linked drawer records');
select is((select expected_minor from register_shifts),65000::bigint,'actual drawer expected 650');
select is((select difference_minor from register_shifts),-500::bigint,'drawer discrepancy is reported separately');
select is((select (result->'summary'->>'gross_margin')::numeric from fixture_report),59.2::numeric,'margin is based on net sales');
select is((select (p->>'received')::numeric from fixture_report f cross join lateral jsonb_array_elements(f.result->'payments') p where p->>'method'='Cash'),200::numeric,'payment breakdown shows recorded Cash sales without supplier refunds');
select is((select (p->>'received')::numeric from fixture_report f cross join lateral jsonb_array_elements(f.result->'payments') p where p->>'method'='GCash'),100::numeric,'payment breakdown shows manually confirmed GCash sales separately');
select is((report_data('a2000000-0000-0000-0000-000000000001','profit',(now() at time zone 'Asia/Manila')::date-1,(now() at time zone 'Asia/Manila')::date-1)->'summary'->'gross_margin'),'null'::jsonb,'zero sales has undefined margin');
select lives_ok($$select report_data('a2000000-0000-0000-0000-000000000001','products',current_date,current_date)$$,'product report is executable with sales, refunds and original cost snapshots');
select is((report_data('a2000000-0000-0000-0000-000000000001','products',current_date,current_date)->'rows'->0->>'net_sales')::numeric,250::numeric,'product revenue reconciles proportional monetary refunds');
select is((report_data('a2000000-0000-0000-0000-000000000001','products',current_date,current_date)->'rows'->0->>'cogs')::numeric,102::numeric,'product COGS uses issued history');
select is((report_data('a2000000-0000-0000-0000-000000000001','products',current_date,current_date)->'rows'->0->>'units')::numeric,3::numeric,'monetary refund does not invent a returned serving count');
select is((report_data('a2000000-0000-0000-0000-000000000001','inventory',current_date,current_date)->>'total')::integer,2,'inventory report includes both base-unit stocks');
select is((report_data('a2000000-0000-0000-0000-000000000001','purchasing',current_date,current_date)->>'total')::integer,2,'purchasing report includes both paid receipts');
select is((report_data('a2000000-0000-0000-0000-000000000001','expenses',current_date,current_date)->'rows'->0->>'net_paid')::numeric,20::numeric,'expense report uses actual paid amount');
select is((select (r->>'net_flow')::numeric from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','cashflow',current_date,current_date)->'rows') r where r->>'section'='Actual business cash flow' and r->>'method'='Cash'),-360::numeric,'Cash outflow is independent of GCash and opening float');
select is((select (r->>'difference')::numeric from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','cashflow',current_date,current_date)->'rows') r where r->>'section'='Full shift reconciliation'),-5::numeric,'register report discloses closing discrepancy');
select save_variant('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a6000000-0000-0000-0000-000000000004',0,'{"productId":"a6000000-0000-0000-0000-000000000002","name":"Alternate meal","sku":"ALT","flavor":"Alternate","portionSize":"150g","price":"100","active":true}');
select save_recipe('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a7000000-0000-0000-0000-000000000002',0,'{"kind":"sale","targetId":"a6000000-0000-0000-0000-000000000004","name":"Alternate","yield":"1","lines":[{"itemId":"a4000000-0000-0000-0000-000000000001","quantity":"150","unit":"g"},{"itemId":"a4000000-0000-0000-0000-000000000002","quantity":"1","unit":"pcs"}]}');
select activate_recipe('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'a7000000-0000-0000-0000-000000000002',1);
select open_shift('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'0');
select post_checkout('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),jsonb_build_object('shiftId',(select id from register_shifts where status='open'),'orderType','pickup','notes','Paired refund allocation','discount','0','payment','{"method":"GCash","tendered":"0","reference":"Actual confirmation","received":true}'::jsonb,'lines','[{"variantId":"a6000000-0000-0000-0000-000000000003","quantity":1,"priceMinor":10000,"recipeId":"a7000000-0000-0000-0000-000000000001"},{"variantId":"a6000000-0000-0000-0000-000000000004","quantity":1,"priceMinor":10000,"recipeId":"a7000000-0000-0000-0000-000000000002"}]'::jsonb));
select post_order_refund('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),(select id from orders where notes='Paired refund allocation'),'0.01','Actual first refund',true,null);
select post_order_refund('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),(select id from orders where notes='Paired refund allocation'),'199.99','Actual remaining refund',true,null);
select is((select (r->>'net_sales')::numeric from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','products',current_date,current_date)->'rows') r where r->>'variant_id'='a6000000-0000-0000-0000-000000000004'),0::numeric,'cumulative partial refunds cannot over-refund a product by a centavo');
select is((select (r->>'received_value')::numeric from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','purchasing',current_date,current_date,0,20,true,'ingredient')->'rows') r where r->>'sku'='CHICKEN'),440::numeric,'ingredient receipt costs aggregate chicken across two receipts');
select is((select (r->>'received_value')::numeric from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','purchasing',current_date,current_date,0,20,true,'ingredient')->'rows') r where r->>'sku'='PACK'),50::numeric,'multi-item purchase separates packaging received costs');
select save_variant('a2000000-0000-0000-0000-000000000001',gen_random_uuid(),'ac000000-0000-0000-0000-000000000003',0,'{"productId":"a6000000-0000-0000-0000-000000000002","name":"Allocation third","sku":"ALLOC-THIRD","flavor":"","portionSize":"","price":"0.04","active":true}');
reset role;
insert into orders(id,store_id,register_shift_id,subtotal_minor,discount_minor,total_minor,order_type,notes,actor,paid_at)
select 'ac000000-0000-0000-0000-000000000001',store_id,register_shift_id,10,0,10,order_type,'Three-line query allocation',actor,'2001-01-01T00:00:00+08' from orders where notes='Paired refund allocation';
insert into order_items(id,store_id,order_id,variant_id,recipe_version_id,product_name,variant_name,flavor,portion_size,sku,quantity,unit_price_minor,subtotal_minor,discount_minor,line_total_minor,category_id,category_name_snapshot)
select x.id,o.store_id,o.id,x.variant,'a7000000-0000-0000-0000-000000000001','Historical penny fixture',x.name,'','','',1,x.amount,x.amount,0,x.amount,'a6000000-0000-0000-0000-000000000001','Meals'
from orders o cross join (values
('ac100000-0000-0000-0000-000000000001'::uuid,'a6000000-0000-0000-0000-000000000003'::uuid,'First',4),
('ac100000-0000-0000-0000-000000000002'::uuid,'a6000000-0000-0000-0000-000000000004'::uuid,'Middle',2),
('ac100000-0000-0000-0000-000000000003'::uuid,'ac000000-0000-0000-0000-000000000003'::uuid,'Third',4)) x(id,variant,name,amount) where o.id='ac000000-0000-0000-0000-000000000001';
insert into order_costs(store_id,order_id,cogs) values('a2000000-0000-0000-0000-000000000001','ac000000-0000-0000-0000-000000000001',0);
insert into payments(store_id,order_id,method,amount_minor,change_minor,external_reference,actor,posted_at) values('a2000000-0000-0000-0000-000000000001','ac000000-0000-0000-0000-000000000001','GCash',10,0,'Historical pennies','a1000000-0000-0000-0000-000000000001','2001-01-01T00:00:00+08');
insert into order_refunds(store_id,order_id,amount_minor,method,reason,actor,posted_at) values
('a2000000-0000-0000-0000-000000000001','ac000000-0000-0000-0000-000000000001',2,'GCash','First','a1000000-0000-0000-0000-000000000001','2001-01-02T00:00:00+08'),
('a2000000-0000-0000-0000-000000000001','ac000000-0000-0000-0000-000000000001',1,'GCash','Second','a1000000-0000-0000-0000-000000000001','2001-01-03T00:00:00+08'),
('a2000000-0000-0000-0000-000000000001','ac000000-0000-0000-0000-000000000001',7,'GCash','Final','a1000000-0000-0000-0000-000000000001','2001-01-04T00:00:00+08');
set local role authenticated;
select ok((select bool_and((r->>'refunds')::numeric>=0 and (r->>'net_sales')::numeric<=0) from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','products','2001-01-03','2001-01-03')->'rows') r),'4c/2c/4c line refunds cannot invent negative refunded amounts on a later date');
select ok((select bool_and((r->>'net_sales')::numeric=0) from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','products','2001-01-01','2001-01-04')->'rows') r),'three-line cumulative refunds cap and reconcile each original line');
-- Query-only historical records in this rolled-back fixture preserve immutable posting timestamps.
reset role;
insert into orders(id,store_id,register_shift_id,subtotal_minor,discount_minor,total_minor,order_type,notes,actor,paid_at)
select 'ab000000-0000-0000-0000-000000000001',store_id,register_shift_id,subtotal_minor,discount_minor,total_minor,order_type,'Historical Manila boundary',actor,'2026-06-01T15:59:59Z' from orders where notes='Paired refund allocation';
insert into order_items(id,store_id,order_id,variant_id,recipe_version_id,product_name,variant_name,flavor,portion_size,sku,quantity,unit_price_minor,subtotal_minor,discount_minor,line_total_minor,category_id,category_name_snapshot)
select gen_random_uuid(),store_id,'ab000000-0000-0000-0000-000000000001',variant_id,recipe_version_id,product_name,variant_name,flavor,portion_size,sku,quantity,unit_price_minor,subtotal_minor,discount_minor,line_total_minor,category_id,category_name_snapshot from order_items where order_id=(select id from orders where notes='Paired refund allocation');
insert into order_costs(store_id,order_id,cogs) values('a2000000-0000-0000-0000-000000000001','ab000000-0000-0000-0000-000000000001',0);
insert into payments(store_id,order_id,method,amount_minor,change_minor,external_reference,actor,posted_at)
values('a2000000-0000-0000-0000-000000000001','ab000000-0000-0000-0000-000000000001','GCash',20000,0,'Historical query fixture','a1000000-0000-0000-0000-000000000001','2026-06-01T15:59:59Z');
insert into order_refunds(store_id,order_id,amount_minor,method,reason,actor,posted_at) values
('a2000000-0000-0000-0000-000000000001','ab000000-0000-0000-0000-000000000001',1,'GCash','First historical partial refund','a1000000-0000-0000-0000-000000000001','2026-06-01T16:00:00Z'),
('a2000000-0000-0000-0000-000000000001','ab000000-0000-0000-0000-000000000001',19999,'GCash','Remaining historical refund','a1000000-0000-0000-0000-000000000001','2026-06-02T16:00:00Z');
insert into expenses(id,store_id,category_id,category_name_snapshot,classification,description,amount_minor,payment_method,paid_at,notes,actor)
select 'ab000000-0000-0000-0000-000000000002',store_id,id,name,'operating','Historical paid expense',2000,'Cash','2026-06-01T15:59:59Z','','a1000000-0000-0000-0000-000000000001' from expense_categories where store_id='a2000000-0000-0000-0000-000000000001' and name='Electricity';
insert into expense_reversals(store_id,expense_id,reason,actor,posted_at) values('a2000000-0000-0000-0000-000000000001','ab000000-0000-0000-0000-000000000002','Later correction','a1000000-0000-0000-0000-000000000001','2026-06-02T16:00:00Z');
set local role authenticated;
select is((report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-01','2026-06-01')->'summary'->>'net_sales')::numeric,200::numeric,'23:59:59 Manila sale belongs to its local day');
select is((report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-02','2026-06-02')->'summary'->>'net_sales')::numeric,-0.01::numeric,'midnight refund belongs to following Manila day');
select is((report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-03','2026-06-03')->'summary'->>'net_sales')::numeric,-199.99::numeric,'later remaining refund is not counted against original sale date');
select is((report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-03','2026-06-03')->'summary'->'gross_margin'),'null'::jsonb,'negative revenue has undefined margin');
select is((report_data('a2000000-0000-0000-0000-000000000001','expenses','2026-06-01','2026-06-01')->'rows'->0->>'net_paid')::numeric,20::numeric,'historical expense uses actual paid date');
select is((report_data('a2000000-0000-0000-0000-000000000001','expenses','2026-06-03','2026-06-03')->'rows'->0->>'net_paid')::numeric,-20::numeric,'expense reversal affects later posting date');
select ok((select bool_and((r->>'net_sales')::numeric=0) from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','products','2026-06-01','2026-06-03')->'rows') r),'each product reconciles full refund across separate dates');
select is((select sum((r->>'refunds')::numeric) from jsonb_array_elements(report_data('a2000000-0000-0000-0000-000000000001','products','2026-06-03','2026-06-03')->'rows') r),199.99::numeric,'later product allocations include cumulative refunds before selected window');
select is(jsonb_array_length(report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-01','2026-06-03',0,1)->'rows'),1,'normal report respects server page size');
select is(jsonb_array_length(report_data('a2000000-0000-0000-0000-000000000001','sales','2026-06-01','2026-06-03',0,1,true)->'rows'),3,'snapshot export includes all matching rows beyond first page');
select throws_ok($$select report_data('ab000000-0000-0000-0000-000000000099','profit',current_date,current_date)$$,'42501','OWNER_REQUIRED','foreign store report denied');
select ok(not has_function_privilege('authenticated','private.period_financials(uuid,timestamptz,timestamptz)','EXECUTE'),'private financial helper cannot bypass owner entry point');
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select throws_ok($$select report_data('a2000000-0000-0000-0000-000000000001','profit',current_date,current_date)$$,'42501','OWNER_REQUIRED','cashier cannot call owner financial aggregation');
select * from finish();
rollback;
