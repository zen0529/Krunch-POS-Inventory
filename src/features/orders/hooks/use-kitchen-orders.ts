import { useQuery } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { kitchenOptions } from '../tanstack/kitchen';
export function useKitchenOrders(
  access: StoreAccess,
  date: string,
  page: number,
) {
  return useQuery(kitchenOptions(access, date, page));
}
