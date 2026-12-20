import { useEffect } from 'react';
import { useBusiness } from '@/features/settings';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { postingSchema } from '../schemas';
import { usePostPurchase } from '../hooks/use-purchases';

export function PurchasePosting({
  access,
  enabled = true,
  purchaseId,
  version,
}: {
  access: StoreAccess;
  enabled?: boolean;
  purchaseId: string;
  version: number;
}) {
  const mutation = usePostPurchase(access);
  const form = useForm({
    resolver: zodResolver(postingSchema),
    defaultValues: { amount: '0', method: 'Cash' as const },
  });
  const business = useBusiness(access);
  const defaultMethod =
    business.data?.default_payment_method === 'GCash' ? 'GCash' : 'Cash';
  const { setValue } = form;
  const { isDirty } = form.formState;
  useEffect(() => {
    if (!isDirty) setValue('method', defaultMethod);
  }, [defaultMethod, isDirty, setValue]);
  const done = () => toast.success('Purchase posted. Stock received.');
  if (!enabled && !mutation.pending && !mutation.storageError) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((input) => {
        if (
          window.confirm(
            'Post this purchase and record the entered payment? Stock and history will become permanent.',
          )
        )
          mutation.mutate(
            {
              ...input,
              storeId: access.storeId,
              purchaseId,
              version,
              key: crypto.randomUUID(),
            },
            { onSuccess: done },
          );
      })}
    >
      <h2 className="text-lg font-semibold">Post purchase</h2>
      <p className="text-sm text-muted-foreground">
        Enter only money actually paid to the supplier. Leave zero for an unpaid
        receipt. GCash is manually recorded.
      </p>
      <fieldset
        disabled={mutation.locked || !enabled}
        className="grid gap-4 sm:grid-cols-2"
      >
        <label>
          Initial payment (PHP)
          <Input inputMode="decimal" {...form.register('amount')} />
          <span className="text-sm text-danger">
            {form.formState.errors.amount?.message}
          </span>
        </label>
        <label>
          Payment method
          <Select {...form.register('method')}>
            <option>Cash</option>
            <option>GCash</option>
            <option>Other</option>
          </Select>
        </label>
        <Button className="justify-self-start">
          {mutation.isPending ? 'Posting…' : 'Confirm purchase posting'}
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
