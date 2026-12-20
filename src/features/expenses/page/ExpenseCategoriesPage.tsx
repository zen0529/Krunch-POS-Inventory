import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useExpenseCategories } from '../hooks/use-expenses';
import { ExpenseCategoryForm } from '../components/ExpenseCategoryForm';
export function ExpenseCategoriesPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerCategories
      key={`${access.storeId}:${access.userId}`}
      access={access}
    />
  ) : (
    <main className="p-6">
      <h1>Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerCategories({ access }: { access: StoreAccess }) {
  const query = useExpenseCategories(access);
  const [editing, setEditing] = useState<Tables<'expense_categories'> | null>(
    null,
  );
  const [revision, setRevision] = useState(0);
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Expense categories</h1>
        <p className="text-muted-foreground">
          Names and classifications are captured when an expense posts. Later
          edits preserve history.
        </p>
        <Link className="text-primary-solid underline" to="/settings">
          Business settings
        </Link>
      </header>
      {query.isPending && <p role="status">Loading categories…</p>}
      {query.error && <p role="alert">{query.error.message}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {query.data?.map((category) => (
            <li
              key={category.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3"
            >
              <span>
                {category.name} · {category.default_classification} ·{' '}
                {category.active ? 'Active' : 'Archived'}
              </span>
              <Button
                variant="outline"
                aria-label={`Edit category ${category.name}`}
                onClick={() => {
                  setEditing(category);
                  setRevision(revision + 1);
                }}
              >
                Edit
              </Button>
            </li>
          ))}
        </ul>
        <div className="space-y-3">
          <ExpenseCategoryForm
            key={`${editing?.id ?? 'new'}:${revision}`}
            access={access}
            initial={editing}
            onSaved={() => {
              setEditing(null);
              setRevision(revision + 1);
            }}
          />
          {editing && (
            <Button variant="outline" onClick={() => setEditing(null)}>
              Create another category
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
