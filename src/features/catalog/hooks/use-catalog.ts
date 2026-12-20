import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import type { MenuFilters } from '../types';
import {
  categoriesOptions,
  productsOptions,
  invalidateCatalog,
} from '../tanstack/catalog';
import {
  saveCategory,
  saveProduct,
  saveVariant,
  uploadProductImage,
} from '../supabase/catalog';

export function useCategories(access: StoreAccess) {
  return useQuery(categoriesOptions(access));
}
export function useProducts(access: StoreAccess, filters: MenuFilters) {
  return useQuery(productsOptions(access, filters));
}
export function useSaveCategory(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveCategory,
    onSuccess: () => invalidateCatalog(client, access),
  });
}
export function useSaveProduct(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveProduct,
    onSuccess: () => invalidateCatalog(client, access),
  });
}
export function useSaveVariant(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveVariant,
    onSuccess: () => invalidateCatalog(client, access),
  });
}
export function useProductImageUpload() {
  return useMutation({ mutationFn: uploadProductImage });
}
