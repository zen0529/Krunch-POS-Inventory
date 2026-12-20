import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { useReversePurchase } from '../hooks/use-purchases';

const schema = z.object({ reason: z.string().trim().min(1).max(1000) });
export function PurchaseReversal({
  access,
  enabled = true,
  purchaseId,
}: {
  access: StoreAccess;
  enabled?: boolean;
  purchaseId: string;
}) {
  const mutation = useReversePurchase(access);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  });
  const done = () =>
    toast.success('Receipt reversed; original history retained.');
  if (!enabled && !mutation.pending && !mutation.storageError) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((input) => {
        if (
          window.confirm(
            'Reverse this erroneous unpaid receipt? This requires no subsequent stock movements, payments or returns.',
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
      <h2 className="text-lg font-semibold">Correct an erroneous receipt</h2>
      <p className="text-sm text-muted-foreground">
        Reversal restores the exact pre-receipt valuation. The server rejects it
        if stock has moved since receipt. Use a supplier return or documented
        adjustment when reversal is unsafe.
      </p>
      <fieldset disabled={mutation.locked || !enabled} className="space-y-3">
        <label>
          Reversal reason
          <Input {...form.register('reason')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <Button variant="outline">Reverse unpaid receipt</Button>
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
