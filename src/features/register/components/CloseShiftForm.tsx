import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { closingSchema } from '../schemas';
import type { useCloseShift } from '../hooks/use-register';
export function CloseShiftForm({
  storeId,
  shiftId,
  expected,
  closed,
  mutation,
  locked,
  onSaved,
}: {
  storeId: string;
  shiftId: string;
  expected: number;
  closed: boolean;
  mutation: ReturnType<typeof useCloseShift>;
  locked: boolean;
  onSaved: () => void;
}) {
  const form = useForm({
    resolver: zodResolver(closingSchema),
    defaultValues: { counted: '', note: '' },
  });
  const counted = useWatch({ control: form.control, name: 'counted' });
  if (
    closed &&
    !mutation.isPending &&
    !mutation.pending &&
    !mutation.storageError
  )
    return null;
  return (
    <form
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) => {
        if (
          window.confirm(
            'Close this drawer using the actual counted cash? This closing snapshot is permanent.',
          )
        )
          mutation.mutate(
            { storeId, shiftId, key: crypto.randomUUID(), ...input },
            { onSuccess: onSaved },
          );
      })}
    >
      <h2 className="text-xl font-bold">Close your shift</h2>
      <fieldset disabled={locked} className="space-y-4">
        <label className="block">
          Counted closing cash (PHP)
          <Input inputMode="decimal" {...form.register('counted')} />
          <span className="text-danger">
            {form.formState.errors.counted?.message}
          </span>
        </label>
        <p>
          Estimated difference:{' '}
          {counted && Number.isFinite(Number(counted))
            ? new Intl.NumberFormat('en-PH', {
                style: 'currency',
                currency: 'PHP',
              }).format(Number(counted) - expected / 100)
            : 'Enter actual count'}
        </p>
        <label className="block">
          Discrepancy note
          <Input {...form.register('note')} />
          <span className="text-danger">
            {form.formState.errors.note?.message}
          </span>
        </label>
        <p className="text-sm text-muted-foreground">
          A nonzero difference requires a note. The server rechecks the ledger
          when closing.
        </p>
        <Button>Close shift</Button>
      </fieldset>
    </form>
  );
}
