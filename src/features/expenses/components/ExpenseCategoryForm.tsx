import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { expenseCategorySchema } from '../schemas';
import { useSaveExpenseCategory } from '../hooks/use-expenses';
export function ExpenseCategoryForm({
  access,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  initial: Tables<'expense_categories'> | null;
  onSaved: () => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const mutation = useSaveExpenseCategory(access);
  const form = useForm({
    resolver: zodResolver(expenseCategorySchema),
    defaultValues: {
      name: initial?.name ?? '',
      classification: (initial?.default_classification ?? 'operating') as
        'operating' | 'capital',
      active: initial?.active ?? true,
    },
  });
  const locked =
    mutation.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <form
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(
          {
            storeId: access.storeId,
            key: crypto.randomUUID(),
            id,
            version: initial?.version ?? 0,
            input,
          },
          { onSuccess: onSaved },
        ),
      )}
    >
      <h2 className="text-xl font-semibold">
        {initial ? 'Edit expense category' : 'Create expense category'}
      </h2>
      <fieldset disabled={locked} className="space-y-3">
        <label className="block">
          Category name
          <Input {...form.register('name')} />
          <span className="text-danger">
            {form.formState.errors.name?.message}
          </span>
        </label>
        <label className="block">
          Default classification
          <Select
            aria-label="Default classification"
            {...form.register('classification')}
          >
            <option value="operating">Operating expense</option>
            <option value="capital">Capital spending</option>
          </Select>
        </label>
        <label className="flex gap-3">
          <input type="checkbox" {...form.register('active')} />
          Active expense category
        </label>
        <Button>Save expense category</Button>
      </fieldset>
      <CommandFeedback
        error={mutation.error}
        retry={() => {
          if (mutation.variables)
            mutation.mutate(mutation.variables, { onSuccess: onSaved });
        }}
      />
    </form>
  );
}
