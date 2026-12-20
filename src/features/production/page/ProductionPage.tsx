import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { useRecipe } from '@/features/recipes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  useBatches,
  useProductionRecipes,
  usePostBatch,
} from '../hooks/use-production';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { BatchForm } from '../components/BatchForm';
import { BatchHistory } from '../components/BatchHistory';

export function ProductionPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerProduction access={access} />
  ) : (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerProduction({ access }: { access: StoreAccess }) {
  const [id, setId] = useState('');
  const [page, setPage] = useState(0);
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const list = useBatches(access, page, from, through);
  const options = useProductionRecipes(access);
  const recipe = useRecipe(access, id);
  const mutation = usePostBatch(access);
  const locked = mutation.locked;
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Production</h1>
        <p className="mt-2 text-muted-foreground">
          Prepare measured batches and preserve actual yield and cost history.
        </p>
      </header>
      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-xl font-bold">New batch</h2>
        <label className="block">
          Active production recipe
          <Select
            aria-label="Active production recipe"
            value={id}
            disabled={locked}
            onChange={(event) => {
              mutation.reset();
              setId(event.target.value);
            }}
          >
            <option value="">Select recipe</option>
            {options.data?.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name} · Version {row.version}
              </option>
            ))}
          </Select>
        </label>
        {options.data?.length === 0 && (
          <p>
            Activate a production recipe in{' '}
            <Link to="/recipes" className="text-primary-solid underline">
              Recipes
            </Link>{' '}
            before preparing a batch.
          </p>
        )}
        {recipe.data && (recipe.data.status === 'active' || locked) && (
          <BatchForm
            key={id}
            access={access}
            recipe={recipe.data}
            mutation={mutation}
            onSaved={() => setId('')}
          />
        )}
        <CommandFeedback
          error={mutation.error}
          pending={!!mutation.pending}
          disabled={mutation.isPending}
          storageError={mutation.storageError}
          retry={() => mutation.retry({ onSuccess: () => setId('') })}
        />
      </section>
      {(list.isFetching || options.isFetching || (id && recipe.isFetching)) && (
        <p role="status">Refreshing production…</p>
      )}
      {(list.error || options.error || recipe.error) && (
        <div className="space-y-3">
          <p role="alert" className="text-danger">
            {list.error?.message ??
              options.error?.message ??
              recipe.error?.message}
          </p>
          <Button
            onClick={() => {
              void list.refetch();
              void options.refetch();
              if (id) void recipe.refetch();
            }}
          >
            Retry production
          </Button>
        </div>
      )}
      <h2 className="text-xl font-bold">Batch history</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          From date
          <Input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Through date
          <Input
            type="date"
            value={through}
            onChange={(event) => {
              setThrough(event.target.value);
              setPage(0);
            }}
          />
        </label>
      </div>
      {list.data?.rows.length === 0 && <p>No batches in this period.</p>}
      {list.data && list.data.rows.length > 0 && (
        <BatchHistory rows={list.data.rows} />
      )}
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
            list.isFetching || !list.data || (page + 1) * 20 >= list.data.total
          }
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Oil: allocate measured normal use through recipes; record discarded oil
        once as wastage. Reconcile estimates with stock counts. Do not record
        the same consumption again as an expense.
      </p>
    </main>
  );
}
