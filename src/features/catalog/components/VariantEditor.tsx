import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { variantSchema, type VariantInput } from '../schemas';
import { useSaveVariant } from '../hooks/use-catalog';

export function VariantEditor({
  access,
  productId,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  productId: string;
  initial?: Tables<'product_variants'>;
  onSaved: () => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [version] = useState(initial?.version ?? 0);
  const form = useForm<VariantInput>({
    resolver: zodResolver(variantSchema),
    defaultValues: initial
      ? {
          productId,
          name: initial.name,
          sku: initial.sku,
          flavor: initial.flavor,
          portionSize: initial.portion_size,
          price: (initial.price_minor / 100).toFixed(2),
          active: initial.active,
        }
      : {
          productId,
          name: '',
          sku: '',
          flavor: '',
          portionSize: '',
          price: '',
          active: true,
        },
  });
  const mutation = useSaveVariant(access);
  const locked =
    mutation.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <form
      className="space-y-4 rounded-md border border-border p-4"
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
      <h3 className="font-semibold">
        {initial ? 'Edit variant' : 'New variant'}
      </h3>
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['name', 'Variant name'],
            ['sku', 'SKU'],
            ['flavor', 'Flavor'],
            ['portionSize', 'Portion size'],
            ['price', 'Price (PHP)'],
          ] as const
        ).map(([field, label]) => (
          <label key={field}>
            {label}
            <Input
              {...form.register(field)}
              inputMode={field === 'price' ? 'decimal' : 'text'}
            />
            <span className="text-sm text-danger">
              {form.formState.errors[field]?.message}
            </span>
          </label>
        ))}
        <label className="flex items-center gap-3">
          <input type="checkbox" {...form.register('active')} />
          Active variant
        </label>
        <p className="text-sm text-muted-foreground sm:col-span-2">
          A valid active recipe is also required before sale. Price changes
          apply to future orders.
        </p>
        <Button className="justify-self-start">Save variant</Button>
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
