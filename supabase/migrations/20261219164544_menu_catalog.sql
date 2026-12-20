create table public.categories (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  name text not null check(length(btrim(name)) between 1 and 80),
  active boolean not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  unique(store_id,id)
);
create unique index categories_name on public.categories(store_id,lower(name));
create table public.products (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  category_id uuid not null,
  name text not null check(length(btrim(name)) between 1 and 120),
  description text not null default '' check(length(description)<=1000),
  image_path text not null default '',
  active boolean not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  unique(store_id,id),
  foreign key(store_id,category_id) references public.categories(store_id,id)
);
create index products_category on public.products(store_id,category_id);
create table public.product_variants (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  product_id uuid not null,
  sku text not null check(length(btrim(sku)) between 1 and 60 and sku=upper(btrim(sku))),
  name text not null check(length(btrim(name)) between 1 and 120),
  flavor text not null default '' check(length(flavor)<=120),
  portion_size text not null default '' check(length(portion_size)<=120),
  price_minor bigint not null check(price_minor between 0 and 99999999999999),
  active boolean not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  unique(store_id,id), unique(store_id,sku),
  foreign key(store_id,product_id) references public.products(store_id,id)
);
create index product_variants_product on public.product_variants(store_id,product_id);
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
revoke all on public.categories,public.products,public.product_variants from public,anon,authenticated;
grant select on public.categories,public.products,public.product_variants to authenticated;
create policy catalog_read on public.categories for select to authenticated
using(private.store_role(store_id)='owner' or (active and private.store_role(store_id)='cashier'));
create policy catalog_read on public.products for select to authenticated
using(private.store_role(store_id)='owner' or (active and private.store_role(store_id)='cashier' and exists(select 1 from public.categories c where c.store_id=products.store_id and c.id=products.category_id and c.active)));
create policy catalog_read on public.product_variants for select to authenticated
using(private.store_role(store_id)='owner' or (active and private.store_role(store_id)='cashier' and exists(select 1 from public.products p where p.store_id=product_variants.store_id and p.id=product_variants.product_id and p.active)));

-- Product photos are intentionally public; only active owners can upload into their store prefix.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy product_image_insert on storage.objects for insert to authenticated
with check(bucket_id='product-images' and private.store_role(((storage.foldername(name))[1])::uuid)='owner' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');
create policy product_image_read on storage.objects for select to authenticated
using(bucket_id='product-images' and private.store_role(((storage.foldername(name))[1])::uuid) is not null);
create policy product_image_delete on storage.objects for delete to authenticated
using(bucket_id='product-images' and private.store_role(((storage.foldername(name))[1])::uuid)='owner');

create function public.save_category(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.categories; r jsonb;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.categories where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='CATEGORY_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  insert into public.categories(id,store_id,name,active) values(p_id,p_store_id,btrim(p_input->>'name'),(p_input->>'active')::boolean)
  on conflict(id) do update set name=excluded.name,active=excluded.active,version=categories.version+1,updated_at=now();
  return private.finish_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id),'category',p_id,'Save category');
end $$;
create function public.save_product(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.products; r jsonb; image text:=p_input->>'imagePath';
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_product',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.products where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='PRODUCT_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  perform 1 from public.categories where store_id=p_store_id and id=(p_input->>'categoryId')::uuid and (active or (p_input->>'active')::boolean=false);
  if not found then raise exception using errcode='22023',message='CATEGORY_NOT_ACTIVE'; end if;
  if image is null or (image<>'' and (image !~ ('^'||p_store_id::text||'/'||p_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$') or not exists(
    select 1 from storage.objects where bucket_id='product-images' and name=image and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
  ))) then raise exception using errcode='22023',message='INVALID_PRODUCT_IMAGE'; end if;
  insert into public.products(id,store_id,category_id,name,description,image_path,active)
  values(p_id,p_store_id,(p_input->>'categoryId')::uuid,btrim(p_input->>'name'),p_input->>'description',image,(p_input->>'active')::boolean)
  on conflict(id) do update set category_id=excluded.category_id,name=excluded.name,description=excluded.description,image_path=excluded.image_path,active=excluded.active,version=products.version+1,updated_at=now();
  return private.finish_request(p_store_id,'save_product',p_key,jsonb_build_object('id',p_id),'product',p_id,'Save product');
end $$;
create function public.save_variant(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.product_variants; r jsonb;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_variant',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.product_variants where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='VARIANT_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  if old.id is not null and old.product_id is distinct from (p_input->>'productId')::uuid then raise exception using errcode='22023',message='VARIANT_PRODUCT_LOCKED'; end if;
  perform 1 from public.products p join public.categories c on c.store_id=p.store_id and c.id=p.category_id
    where p.store_id=p_store_id and p.id=(p_input->>'productId')::uuid and ((p.active and c.active) or (p_input->>'active')::boolean=false);
  if not found then raise exception using errcode='22023',message='PRODUCT_NOT_ACTIVE'; end if;
  insert into public.product_variants(id,store_id,product_id,sku,name,flavor,portion_size,price_minor,active)
  values(p_id,p_store_id,(p_input->>'productId')::uuid,upper(btrim(p_input->>'sku')),btrim(p_input->>'name'),p_input->>'flavor',p_input->>'portionSize',(private.money(p_input->>'price')*100)::bigint,(p_input->>'active')::boolean)
  on conflict(id) do update set sku=excluded.sku,name=excluded.name,flavor=excluded.flavor,portion_size=excluded.portion_size,price_minor=excluded.price_minor,active=excluded.active,version=product_variants.version+1,updated_at=now();
  return private.finish_request(p_store_id,'save_variant',p_key,jsonb_build_object('id',p_id),'variant',p_id,'Save variant');
end $$;
revoke all on function public.save_category(uuid,uuid,uuid,bigint,jsonb),public.save_product(uuid,uuid,uuid,bigint,jsonb),public.save_variant(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_category(uuid,uuid,uuid,bigint,jsonb),public.save_product(uuid,uuid,uuid,bigint,jsonb),public.save_variant(uuid,uuid,uuid,bigint,jsonb) to authenticated;
