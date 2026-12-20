import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import type { StoreAccess } from '@/features/auth';
import { useRefund } from '../hooks/use-orders';
import { useOpenDrawers } from '@/features/register';
import { refundSchema } from '../schemas';
export function RefundForm({
  access,
  orderId,
  method,
  remaining,
}: {
  access: StoreAccess;
  orderId: string;
  method: string;
  remaining: number;
}) {
  const form = useForm({
    resolver: zodResolver(refundSchema),
    defaultValues: { amount: '', reason: '', shiftId: '', confirmed: false },
  });
  const drawers = useOpenDrawers(access);
  const mutation = useRefund(access, orderId);
  const locked = mutation.locked;
  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) => {
        if (method === 'Cash' && !input.shiftId) {
          form.setError('shiftId', {
            message: 'Choose the actual open drawer used.',
          });
          return;
        }
        if (
          window.confirm(
            'Record the actual refund? Food and stock will not be automatically returned.',
          )
        )
          mutation.mutate(
            {
              ...input,
              shiftId: method === 'Cash' ? input.shiftId : null,
              storeId: access.storeId,
              key: crypto.randomUUID(),
              orderId,
            },
            { onSuccess: () => form.reset() },
          );
      })}
    >
      <h2 className="text-xl font-bold">Record actual refund</h2>
      <p>
        Original method: {method}. Remaining refundable: ₱
        {(remaining / 100).toFixed(2)}. No automatic restocking or GCash
        transfer.
      </p>
      <fieldset disabled={locked || remaining <= 0} className="space-y-3">
        <label className="block">
          Refund amount (PHP)
          <Input inputMode="decimal" {...form.register('amount')} />
        </label>
        <label className="block">
          Refund reason
          <Input {...form.register('reason')} />
        </label>
        {method === 'Cash' && (
          <>
            <label htmlFor="refund-drawer" className="block">
              Actual refund drawer
            </label>
            <select
              id="refund-drawer"
              className="block min-h-11 w-full rounded-md border border-border bg-surface p-2"
              {...form.register('shiftId')}
            >
              <option value="">Choose open drawer</option>
              {drawers.data?.map((drawer) => (
                <option key={drawer.id} value={drawer.id ?? ''}>
                  Shift {drawer.document_no} ·{' '}
                  {drawer.store_memberships?.profiles?.display_name} · ₱
                  {((drawer.current_expected_minor ?? 0) / 100).toFixed(2)}
                </option>
              ))}
            </select>
            {drawers.isPending && <p role="status">Loading open drawers…</p>}
            {drawers.error && <p role="alert">{drawers.error.message}</p>}
            <Button
              type="button"
              variant="outline"
              onClick={() => void drawers.refetch()}
            >
              Refresh open drawers
            </Button>
          </>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register('confirmed')} />I made and
          confirmed this actual refund
        </label>
        {Object.entries(form.formState.errors).map(([key, error]) => (
          <p role="alert" key={key} className="text-danger">
            {error?.message}
          </p>
        ))}
        <Button>Record refund</Button>
      </fieldset>
      {mutation.storageError && (
        <p role="alert" className="text-danger">
          {mutation.storageError}
        </p>
      )}
      {mutation.pending && (
        <div className="space-y-2">
          <p>
            Saved refund: ₱{mutation.pending.amount} · {mutation.pending.reason}
          </p>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.retry({ onSuccess: () => form.reset() })}
          >
            Retry saved refund
          </Button>
        </div>
      )}
      <CommandFeedback
        error={mutation.error}
        retry={() => mutation.retry({ onSuccess: () => form.reset() })}
      />
    </form>
  );
}
