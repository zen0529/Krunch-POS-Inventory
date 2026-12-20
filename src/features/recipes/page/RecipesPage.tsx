import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useRecipes, useRecipe, useRecipeChoices } from '../hooks/use-recipes';
import { RecipeEditor } from '../components/RecipeEditor';
import { RecipeCost } from '../components/RecipeCost';
import { RecipeActions } from '../components/RecipeActions';

export function RecipesPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerRecipes access={access} />
  ) : (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerRecipes({ access }: { access: StoreAccess }) {
  const { recipeId } = useParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [id, setId] = useState(recipeId ?? '');
  const [mode, setMode] = useState<'view' | 'new' | 'edit' | 'clone'>('view');
  const list = useRecipes(access, search, status, page);
  const detail = useRecipe(access, id);
  const choices = useRecipeChoices(access);
  const recipe = detail.data;
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Recipes</h1>
          <p className="mt-2 text-muted-foreground">
            Measured ingredients, immutable versions and current cost estimates.
          </p>
        </div>
        <Button
          disabled={!choices.data}
          onClick={() => {
            setId('');
            setMode('new');
          }}
        >
          New recipe
        </Button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Search recipes
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Recipe status
          <Select
            aria-label="Recipe status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="">All versions</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="retired">Retired</option>
          </Select>
        </label>
      </div>
      {(list.isFetching || choices.isFetching || (id && detail.isFetching)) && (
        <p role="status">Refreshing recipes…</p>
      )}
      {(list.error || choices.error || detail.error) && (
        <div className="space-y-3">
          <p role="alert" className="text-danger">
            {list.error?.message ??
              choices.error?.message ??
              detail.error?.message}
          </p>
          <Button
            onClick={() => {
              void list.refetch();
              void choices.refetch();
              if (id) void detail.refetch();
            }}
          >
            Retry recipes
          </Button>
        </div>
      )}
      {list.data?.rows.length === 0 && (
        <p>
          No matching recipes. Configure inventory and menu variants, then add a
          measured recipe.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.data?.rows.map((row) => (
          <section
            key={row.id}
            className="space-y-3 rounded-lg border border-border bg-surface p-5"
          >
            <h2 className="font-bold">{row.name}</h2>
            <p className="text-sm capitalize">
              {row.kind} · {row.status} ·{' '}
              {row.version
                ? `Version ${row.version}`
                : `Draft revision ${row.revision}`}
            </p>
            <p className="text-sm text-muted-foreground">
              {row.product_variants?.name ?? row.inventory_items?.name} ·{' '}
              {row.yield_base_qty} {row.output_unit_snapshot}
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setId(row.id);
                setMode('view');
              }}
            >
              View recipe {row.name}
            </Button>
          </section>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          disabled={!page || list.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page + 1}</span>
        <Button
          variant="outline"
          disabled={
            !list.data || list.isFetching || (page + 1) * 20 >= list.data.total
          }
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
      {(mode === 'new' || (id && recipe)) && (
        <section
          className="space-y-5 rounded-lg border border-border bg-surface p-5"
          aria-label="Recipe editor"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              {mode === 'new' ? 'New recipe' : recipe?.name}
            </h2>
            <Button
              variant="ghost"
              onClick={() => {
                setId('');
                setMode('view');
              }}
            >
              Close recipe
            </Button>
          </div>
          {mode !== 'view' && choices.data && (
            <RecipeEditor
              key={`${id}-${mode}`}
              access={access}
              choices={choices.data}
              initial={mode === 'new' ? undefined : recipe}
              clone={mode === 'clone'}
              onSaved={() => {
                setId('');
                setMode('view');
              }}
            />
          )}
          {mode === 'view' && recipe && (
            <>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={!choices.data}
                  onClick={() =>
                    setMode(recipe.status === 'draft' ? 'edit' : 'clone')
                  }
                >
                  {recipe.status === 'draft'
                    ? 'Edit draft'
                    : 'Create new version'}
                </Button>
              </div>
              <RecipeCost recipe={recipe} />
              <RecipeActions
                key={`${recipe.id}-${recipe.status}`}
                access={access}
                recipe={recipe}
              />
            </>
          )}
        </section>
      )}
    </main>
  );
}
