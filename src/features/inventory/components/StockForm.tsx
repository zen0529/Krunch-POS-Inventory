import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { stockSchema, type StockInput } from '../schemas';
import { usePostStock } from '../hooks/use-inventory';
import { CommandFeedback } from '@/components/shared/CommandFeedback';

export function StockForm({
  access,
  enabled = true,
  itemId,
  baseUnit,
}: {
  access: StoreAccess;
  enabled?: boolean;
  itemId: string;
  baseUnit: string;
}) {
  const mutation = usePostStock(access);
  const form = useForm<StockInput>({
    resolver: zodResolver(stockSchema),
    defaultValues: {
      kind: 'opening',
      quantity: '',
      value: '',
      zeroAcknowledged: false,
      reason: '',
    },
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const inbound = kind === 'opening' || kind === 'adjustment_in';
  const saved = () => {
    toast.success('Stock movement posted.');
    form.reset();
  };
  if (!enabled && !mutation.pending && !mutation.storageError) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((stock) => {
        if (
          window.confirm(
            'Post this stock movement? It will be recorded permanently.',
          )
        )
          mutation.mutate(
            {
              storeId: access.storeId,
              itemId,
              key: crypto.randomUUID(),
              stock,
            },
            { onSuccess: saved },
          );
      })}
    >
      <h2 className="text-lg font-semibold">Record stock movement</h2>
      <fieldset
        className="grid gap-4 sm:grid-cols-2"
        disabled={mutation.locked || !enabled}
      >
        <label>
          Movement
          <Select {...form.register('kind')}>
            <option value="opening">Opening stock</option>
            <option value="adjustment_in">Adjustment in</option>
            <option value="adjustment_out">Adjustment out</option>
            <option value="wastage">Waste / spoilage</option>
          </Select>
        </label>
        <label>
          Quantity ({baseUnit})
          <Input inputMode="decimal" {...form.register('quantity')} />
          <span className="text-sm text-danger">
            {form.formState.errors.quantity?.message}
          </span>
        </label>
        {inbound && (
          <>
            <label>
              Total stock value (PHP)
              <Input inputMode="decimal" {...form.register('value')} />
              <span className="text-sm text-danger">
                {form.formState.errors.value?.message}
              </span>
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" {...form.register('zeroAcknowledged')} />I
              acknowledge zero valuation if entered.
            </label>
          </>
        )}
        <label className="sm:col-span-2">
          Reason
          <Input {...form.register('reason')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <p className="text-sm text-muted-foreground sm:col-span-2">
          Outbound movements use current weighted average cost. Waste is
          recorded as inventory loss; do not enter the same loss as an expense.
        </p>
        <Button className="justify-self-start">
          {mutation.isPending ? 'Posting…' : 'Post movement'}
        </Button>
      </fieldset>
      <CommandFeedback
        error={mutation.error}
        pending={!!mutation.pending}
        disabled={mutation.isPending}
        storageError={mutation.storageError}
        retry={() => mutation.retry({ onSuccess: saved })}
      />
    </form>
  );
}
