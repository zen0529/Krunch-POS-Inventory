import type { readRecipe, readRecipeChoices } from './supabase/recipes';
export type RecipeDetail = Awaited<ReturnType<typeof readRecipe>>;
export type RecipeChoices = Awaited<ReturnType<typeof readRecipeChoices>>;
