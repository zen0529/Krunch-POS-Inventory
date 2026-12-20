import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import type { CategoryInput, ProductInput, VariantInput } from '../schemas';
import type { MenuFilters } from '../types';
import { validateImageFile } from '@/lib/image';
import type { Tables } from '@/types/database';

export async function readCategories(storeId: string, signal: AbortSignal) {
  const rows: Tables<'categories'>[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('store_id', storeId)
      .order('sort_order')
      .order('name')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
export async function readProducts(
  storeId: string,
  filters: MenuFilters,
  signal: AbortSignal,
) {
  let query = supabase
    .from('products')
    .select('*,product_variants(*)', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('active', filters.status === 'active')
    .ilike('name', `%${filters.search.replace(/[%_]/g, '')}%`);
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
  const { data, error, count } = await query
    .order('name')
    .order('id')
    .range(filters.page * 20, filters.page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return {
    rows: data.map((row) => ({
      ...row,
      imageUrl: productImageUrl(row.image_path),
    })),
    total: count ?? 0,
  };
}
type Command<T> = {
  storeId: string;
  key: string;
  id: string;
  version: number;
  input: T;
};
export function saveCategory(value: Command<CategoryInput>) {
  return commandResult(
    supabase.rpc('save_category', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_version: value.version,
      p_input: value.input,
    }),
  );
}
export function saveProduct(value: Command<ProductInput>) {
  return commandResult(
    supabase.rpc('save_product', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_version: value.version,
      p_input: value.input,
    }),
  );
}
export function saveVariant(value: Command<VariantInput>) {
  return commandResult(
    supabase.rpc('save_variant', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_version: value.version,
      p_input: value.input,
    }),
  );
}
function productImageUrl(path: string) {
  return path
    ? supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
    : '';
}
export async function uploadProductImage(value: {
  storeId: string;
  productId: string;
  file: File;
}) {
  const { file } = value;
  const extension = await validateImageFile(file);
  const path = `${value.storeId}/${value.productId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from('product-images')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return { path, url: productImageUrl(path) };
}
