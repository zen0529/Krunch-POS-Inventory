import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  recipeOptions,
  recipesOptions,
  recipeChoicesOptions,
  invalidateRecipes,
} from '../tanstack/recipes';
import { activateRecipe, retireRecipe, saveRecipe } from '../supabase/recipes';

export function useRecipes(
  access: StoreAccess,
  search: string,
  status: string,
  page: number,
) {
  return useQuery(recipesOptions(access, search, status, page));
}
export function useRecipe(access: StoreAccess, id: string) {
  return useQuery(recipeOptions(access, id));
}
export function useRecipeChoices(access: StoreAccess) {
  return useQuery(recipeChoicesOptions(access));
}
export function useSaveRecipe(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveRecipe,
    onSuccess: () => invalidateRecipes(client, access),
  });
}
export function useActivateRecipe(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: activateRecipe,
    onSuccess: () => invalidateRecipes(client, access),
  });
}
export function useRetireRecipe(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: retireRecipe,
    onSuccess: () => invalidateRecipes(client, access),
  });
}
