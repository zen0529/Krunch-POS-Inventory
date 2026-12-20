import type { Tables } from '@/types/database';
export type MenuProduct = Tables<'products'> & {
  imageUrl: string;
  product_variants: Tables<'product_variants'>[];
};
export type MenuFilters = {
  search: string;
  categoryId: string;
  status: 'active' | 'archived';
  page: number;
};
