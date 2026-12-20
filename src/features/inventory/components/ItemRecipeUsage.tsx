import { useState } from 'react';
import { Link } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useItemRecipeUsage } from '../hooks/use-inventory';
export function ItemRecipeUsage({
  access,
  itemId,
}: {
  access: StoreAccess;
  itemId: string;
}) {
  const [page, setPage] = useState(0);
  const query = useItemRecipeUsage(access, itemId, page);
  return (
    <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
      <h2 className="text-xl font-bold">Recipe usage</h2>
      {query.isFetching && <p role="status">Refreshing recipe usage…</p>}
      {query.error && (
        <>
          <p role="alert" className="text-danger">
            {query.error.message}
          </p>
          <Button onClick={() => void query.refetch()}>
            Retry recipe usage
          </Button>
        </>
      )}
      {query.data?.rows.length === 0 && <p>No recipe references this item.</p>}
      {query.data?.rows.map((recipe) => (
        <p key={recipe.id}>
          <Link
            className="text-primary-solid underline"
            to={`/recipes/${recipe.id}`}
          >
            {recipe.name}
          </Link>{' '}
          · {recipe.status} ·{' '}
          {recipe.version ? `Version ${recipe.version}` : 'Draft'}
        </p>
      ))}
      <p className="text-sm text-muted-foreground">
        Retire active recipes using this item and bring its stock to zero before
        archiving.
      </p>
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          disabled={!page || query.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Previous recipes
        </Button>
        <span>Page {page + 1}</span>
        <Button
          variant="outline"
          disabled={
            !query.data ||
            query.isFetching ||
            (page + 1) * 20 >= query.data.total
          }
          onClick={() => setPage(page + 1)}
        >
          Next recipes
        </Button>
      </div>
    </section>
  );
}
