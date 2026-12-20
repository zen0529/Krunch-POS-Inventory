import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  readRecipes,
  readRecipe,
  readRecipeChoices,
} from '../supabase/recipes';

export const recipesKey = (access: StoreAccess) =>
  ['recipes', access.storeId, access.userId, access.role] as const;
export const recipesOptions = (
  access: StoreAccess,
  search: string,
  status: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...recipesKey(access), 'list', search, status, page],
    queryFn: ({ signal }) =>
      readRecipes(access.storeId, search, status, page, signal),
    staleTime: 30_000,
  });
export const recipeOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...recipesKey(access), 'detail', id],
    queryFn: ({ signal }) => readRecipe(access.storeId, id, signal),
    enabled: !!id,
    staleTime: 5_000,
  });
export const recipeChoicesOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...recipesKey(access), 'choices'],
    queryFn: ({ signal }) => readRecipeChoices(access.storeId, signal),
    staleTime: 30_000,
  });
export function invalidateRecipes(client: QueryClient, access: StoreAccess) {
  return Promise.all(
    ['recipes', 'inventory', 'production', 'pos'].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
