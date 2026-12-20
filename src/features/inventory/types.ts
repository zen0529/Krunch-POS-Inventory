import type { Tables } from '@/types/database';

export type InventoryItem = Tables<'inventory_items'> & {
  inventory_balances: Tables<'inventory_balances'>;
};
export type InventoryFilters = {
  search: string;
  type: string;
  status: string;
  active: boolean;
  page: number;
  sort: 'name' | 'sku';
  ascending: boolean;
};
export const inventoryPageSize = 20;
export type MovementFilters = {
  from: string;
  through: string;
  kind: string;
  page: number;
};
export type MovementExport = Pick<
  Tables<'inventory_movements'>,
  'posted_at' | 'movement_type' | 'reason'
> & { signed_qty: string; signed_value: string };
