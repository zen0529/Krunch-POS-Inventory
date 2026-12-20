import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { categorySchema, type CategoryInput } from '../schemas';
import { useSaveCategory } from '../hooks/use-catalog';

export function CategoryEditor({
  access,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  initial?: Tables<'categories'>;
  onSaved: () => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [version] = useState(initial?.version ?? 0);
  const form = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: initial?.name ?? '',
      active: initial?.active ?? true,
      sortOrder: initial?.sort_order ?? 0,
    },
  });
  const mutation = useSaveCategory(access);
  const locked =
    mutation.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(
          {
            storeId: access.storeId,
            key: crypto.randomUUID(),
            id,
            version,
            input,
          },
          { onSuccess: onSaved },
        ),
      )}
    >
      <fieldset disabled={locked} className="space-y-4">
        <label className="block">
          Category name
          <Input {...form.register('name')} />
          <span className="text-danger">
            {form.formState.errors.name?.message}
          </span>
        </label>
        <label className="flex gap-3">
          <input type="checkbox" {...form.register('active')} />
          Active category
        </label>
        <label className="block">
          Category display order
          <Input
            type="number"
            min={0}
            max={9999}
            {...form.register('sortOrder', { valueAsNumber: true })}
          />
          <span className="text-danger">
            {form.formState.errors.sortOrder?.message}
          </span>
        </label>
        <p className="text-sm text-muted-foreground">
          Archiving hides this category and its products from the register.
          History is preserved.
        </p>
        <Button>Save category</Button>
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
