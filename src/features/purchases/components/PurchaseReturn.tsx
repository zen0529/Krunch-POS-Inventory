import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { returnSchema } from '../schemas';
import { useReturnPurchase } from '../hooks/use-purchases';

export function PurchaseReturn({
  access,
  enabled = true,
  purchaseId,
  items,
}: {
  access: StoreAccess;
  enabled?: boolean;
  purchaseId: string;
  items: { id: string; name: string; unit: string }[];
}) {
  const mutation = useReturnPurchase(access);
  const form = useForm({
    resolver: zodResolver(returnSchema),
    defaultValues: { itemId: '', quantity: '', reason: '' },
  });
  const done = () => {
    toast.success('Stock returned and supplier credit recorded.');
    form.reset();
  };
  if (!enabled && !mutation.pending && !mutation.storageError) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((input) => {
        if (
          window.confirm(
            'Return this actual stock to the supplier? It reduces stock at current cost and records supplier credit at the original purchase price.',
          )
        )
          mutation.mutate(
            {
              ...input,
              storeId: access.storeId,
              purchaseId,
              key: crypto.randomUUID(),
            },
            { onSuccess: done },
          );
      })}
    >
      <h2 className="text-lg font-semibold">Return purchased stock</h2>
      <p className="text-sm text-muted-foreground">
        Enter base units. Credit uses the original supplier price; stock uses
        current weighted cost. Any valuation difference is recorded separately.
        Record an actual supplier refund only after receiving it.
      </p>
      <fieldset
        disabled={mutation.locked || !enabled}
        className="grid gap-4 sm:grid-cols-2"
      >
        <label>
          Returned item
          <Select {...form.register('itemId')}>
            <option value="">Select purchase item</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.unit})
              </option>
            ))}
          </Select>
          <span className="text-sm text-danger">
            {form.formState.errors.itemId?.message}
          </span>
        </label>
        <label>
          Returned quantity (base units)
          <Input inputMode="decimal" {...form.register('quantity')} />
          <span className="text-sm text-danger">
            {form.formState.errors.quantity?.message}
          </span>
        </label>
        <label className="sm:col-span-2">
          Return reason
          <Input {...form.register('reason')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <Button className="justify-self-start">
          {mutation.isPending ? 'Returning…' : 'Confirm supplier return'}
        </Button>
      </fieldset>
      <CommandFeedback
        error={mutation.error}
        pending={!!mutation.pending}
        disabled={mutation.isPending}
        storageError={mutation.storageError}
        retry={() => {
          mutation.retry({ onSuccess: done });
        }}
      />
    </form>
  );
}
