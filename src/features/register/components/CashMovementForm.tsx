import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { movementSchema } from '../schemas';
import type { usePostRegisterMovement } from '../hooks/use-register';
export function CashMovementForm({
  storeId,
  shiftId,
  closed,
  mutation,
  locked,
}: {
  storeId: string;
  shiftId: string;
  closed: boolean;
  mutation: ReturnType<typeof usePostRegisterMovement>;
  locked: boolean;
}) {
  const form = useForm({
    resolver: zodResolver(movementSchema),
    defaultValues: { kind: 'pay_in' as const, amount: '', reason: '' },
  });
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
          window.confirm('Record this actual, owner-authorized cash movement?')
        )
          mutation.mutate(
            { storeId, shiftId, key: crypto.randomUUID(), ...input },
            { onSuccess: () => form.reset() },
          );
      })}
    >
      <h2 className="text-xl font-bold">Owner-authorized cash movement</h2>
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        <label>
          Movement type
          <Select aria-label="Movement type" {...form.register('kind')}>
            <option value="pay_in">Pay in</option>
            <option value="pay_out">Pay out</option>
          </Select>
        </label>
        <label>
          Cash amount (PHP)
          <Input inputMode="decimal" {...form.register('amount')} />
          <span className="text-danger">
            {form.formState.errors.amount?.message}
          </span>
        </label>
        <label className="sm:col-span-2">
          Movement reason
          <Input {...form.register('reason')} />
          <span className="text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <Button className="justify-self-start">Record cash movement</Button>
      </fieldset>
    </form>
  );
}
