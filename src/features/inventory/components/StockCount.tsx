import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCount, usePostCount, useStartCount } from '../hooks/use-inventory';
import { countSchema } from '../schemas';
import { CommandError } from '@/lib/command';
import { CommandFeedback } from '@/components/shared/CommandFeedback';

export function StockCount({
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
  const [countId, setCountId] = useState('');
  const [reason, setReason] = useState('');
  const start = useStartCount();
  const post = usePostCount(access);
  const snapshot = useCount(access, countId);
  const form = useForm({
    resolver: zodResolver(countSchema),
    defaultValues: { quantity: '', value: '0', zeroAcknowledged: false },
  });
  const uncertainStart =
    start.error instanceof CommandError && start.error.uncertain;

  const finished = () => {
    toast.success('Stock count posted.');
    setCountId('');
    post.reset();
    start.reset();
    form.reset();
    setReason('');
  };
  if (!enabled && !post.pending && !post.storageError) return null;
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Physical stock count</h2>
      <p className="text-sm text-muted-foreground">
        Start to capture expected stock, then measure actual stock. Any
        intervening movement requires a fresh count.
      </p>
      {!countId ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            start.mutate(
              {
                storeId: access.storeId,
                countId: crypto.randomUUID(),
                itemId,
                reason,
              },
              { onSuccess: setCountId },
            );
          }}
        >
          <label>
            Count reason
            <Input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              maxLength={1000}
              disabled={
                start.isPending || uncertainStart || post.locked || !enabled
              }
            />
          </label>
          <Button
            disabled={
              !reason.trim() ||
              start.isPending ||
              uncertainStart ||
              post.locked ||
              !enabled
            }
          >
            Start count
          </Button>
          {uncertainStart && start.variables && (
            <Button
              type="button"
              onClick={() =>
                start.mutate(start.variables!, { onSuccess: setCountId })
              }
            >
              Retry same count
            </Button>
          )}
          {start.error && (
            <p role="alert" className="text-danger">
              {uncertainStart
                ? 'Result uncertain. Retry the same count request.'
                : start.error.message}
            </p>
          )}
        </form>
      ) : (
        <>
          {snapshot.isPending && <p role="status">Loading count snapshot…</p>}
          {snapshot.error && (
            <>
              <p role="alert">{snapshot.error.message}</p>
              <Button onClick={() => void snapshot.refetch()}>
                Retry count snapshot
              </Button>
            </>
          )}
          {snapshot.data && (
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit((input) => {
                if (
                  window.confirm(
                    'Post all differences for this item? This permanently adjusts inventory.',
                  )
                )
                  post.mutate(
                    {
                      ...input,
                      storeId: access.storeId,
                      itemId,
                      countId,
                      key: crypto.randomUUID(),
                    },
                    { onSuccess: finished },
                  );
              })}
            >
              <p>
                Expected:{' '}
                <strong>
                  {snapshot.data.expected_qty} {baseUnit}
                </strong>
              </p>
              <fieldset
                disabled={post.locked || !enabled}
                className="grid gap-4 sm:grid-cols-2"
              >
                <label>
                  Actual counted ({baseUnit})
                  <Input inputMode="decimal" {...form.register('quantity')} />
                  <span className="text-sm text-danger">
                    {form.formState.errors.quantity?.message}
                  </span>
                </label>
                <label>
                  Value of extra stock found (PHP)
                  <Input inputMode="decimal" {...form.register('value')} />
                  <span className="text-sm text-danger">
                    {form.formState.errors.value?.message}
                  </span>
                </label>
                <label className="flex items-center gap-2 sm:col-span-2">
                  <input
                    type="checkbox"
                    {...form.register('zeroAcknowledged')}
                  />
                  I acknowledge zero valuation for extra stock if entered.
                </label>
                <Button className="justify-self-start">Confirm count</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCountId('');
                    post.reset();
                    start.reset();
                  }}
                >
                  Leave draft and recount
                </Button>
              </fieldset>
            </form>
          )}
        </>
      )}
      <CommandFeedback
        error={post.error}
        pending={!!post.pending}
        disabled={post.isPending}
        storageError={post.storageError}
        retry={() => post.retry({ onSuccess: finished })}
      />
    </section>
  );
}
