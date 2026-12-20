import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import type { StoreAccess } from '@/features/auth';
import { useReturnAvailability, useStockReturn } from '../hooks/use-orders';
import { stockReturnSchema } from '../schemas';
export function StockReturnForm({
  access,
  orderId,
}: {
  access: StoreAccess;
  orderId: string;
}) {
  const [page, setPage] = useState(0);
  const query = useReturnAvailability(access, orderId, page);
  const mutation = useStockReturn(access, orderId);
  const locked = mutation.locked;
  const form = useForm({
    resolver: zodResolver(stockReturnSchema),
    defaultValues: {
      source: '',
      quantity: '',
      reason: '',
      safeUnopened: false,
    },
  });
  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) => {
        const source = query.data?.rows.find(
          (row) => `${row.order_item_id}:${row.item_id}` === input.source,
        );
        if (!source?.order_item_id || !source.item_id) {
          form.setError('source', {
            message: 'Select an original consumption on this page.',
          });
          return;
        }
        if (
          window.confirm(
            'Return only this actual unused unopened stock at its original issue cost?',
          )
        )
          mutation.mutate(
            {
              storeId: access.storeId,
              key: crypto.randomUUID(),
              orderItemId: source.order_item_id,
              itemId: source.item_id,
              quantity: input.quantity,
              reason: input.reason,
              safeUnopened: input.safeUnopened,
            },
            { onSuccess: () => form.reset() },
          );
      })}
    >
      <h2 className="text-xl font-bold">Return safe unopened stock</h2>
      <p>
        Use only for actual unused unopened items. Prepared food refunds do not
        qualify automatically. This changes stock and offsets original issue
        cost; it does not refund money.
      </p>
      {query.isPending && <p role="status">Loading original consumptions…</p>}
      {query.error && <p role="alert">{query.error.message}</p>}
      <fieldset disabled={locked} className="space-y-3">
        <label htmlFor="return-consumption" className="block">
          Original consumption
        </label>
        <select
          id="return-consumption"
          className="block min-h-11 w-full rounded-md border border-border bg-surface p-2"
          {...form.register('source')}
        >
          <option value="">Choose issued item</option>
          {query.data?.rows.map((row) => (
            <option
              key={`${row.order_item_id}:${row.item_id}`}
              value={`${row.order_item_id}:${row.item_id}`}
              disabled={!row.available_qty}
            >
              {row.item_name} · {row.available_qty} {row.base_unit_snapshot}{' '}
              available · line {row.order_item_id?.slice(0, 8)}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!page}
            onClick={() => {
              form.setValue('source', '');
              setPage(page - 1);
            }}
          >
            Previous consumptions
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={(page + 1) * 20 >= (query.data?.total ?? 0)}
            onClick={() => {
              form.setValue('source', '');
              setPage(page + 1);
            }}
          >
            Next consumptions
          </Button>
        </div>
        <label className="block">
          Return quantity in base units
          <Input inputMode="decimal" {...form.register('quantity')} />
        </label>
        <label className="block">
          Stock return reason
          <Input {...form.register('reason')} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register('safeUnopened')} />I verified
          an actual safe unused unopened return
        </label>
        {Object.entries(form.formState.errors).map(([key, error]) => (
          <p role="alert" key={key} className="text-danger">
            {error?.message}
          </p>
        ))}
        <Button>Record stock return</Button>
      </fieldset>
      {mutation.storageError && (
        <p role="alert" className="text-danger">
          {mutation.storageError}
        </p>
      )}
      {mutation.pending && (
        <div className="space-y-2">
          <p>
            Saved return: {mutation.pending.quantity} base units ·{' '}
            {mutation.pending.reason}
          </p>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.retry({ onSuccess: () => form.reset() })}
          >
            Retry saved stock return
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
