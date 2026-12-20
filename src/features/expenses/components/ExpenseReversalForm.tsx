import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { StoreAccess } from '@/features/auth';
import { useOpenDrawers } from '@/features/register';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { useReverseExpense } from '../hooks/use-expenses';
import { expenseReversalSchema } from '../schemas';
export function ExpenseReversalForm({
  access,
  id,
  method,
  linked,
  reversed,
}: {
  access: StoreAccess;
  id: string;
  method: string;
  linked: boolean;
  reversed: boolean;
}) {
  const mutation = useReverseExpense(access, id);
  const drawers = useOpenDrawers(access);
  const form = useForm({
    resolver: zodResolver(expenseReversalSchema),
    defaultValues: { reason: '', confirmed: false, shiftId: '' },
  });
  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) => {
        if (linked && !input.shiftId) {
          form.setError('shiftId', {
            message: 'Choose the actual drawer receiving the restored cash.',
          });
          return;
        }
        if (
          window.confirm(
            'Reverse this recorded expense and restore any linked drawer cash?',
          )
        )
          mutation.mutate(
            {
              ...input,
              storeId: access.storeId,
              key: crypto.randomUUID(),
              expenseId: id,
              shiftId:
                method === 'Cash' && input.shiftId ? input.shiftId : null,
            },
            { onSuccess: () => form.reset() },
          );
      })}
    >
      <h2 className="text-xl font-bold">Reverse expense</h2>
      <p>
        Keep the original record and explain the correction. Confirm the payment
        was returned or the original entry was erroneous. Restore drawer cash
        only where physically appropriate.
      </p>
      <fieldset className="space-y-3" disabled={mutation.locked || reversed}>
        <label className="block">
          Expense reversal reason
          <Input {...form.register('reason')} />
        </label>
        {method === 'Cash' && (
          <>
            <label htmlFor="expense-reversal-drawer" className="block">
              Actual drawer receiving restored cash
            </label>
            <Select id="expense-reversal-drawer" {...form.register('shiftId')}>
              <option value="">Outside the drawer</option>
              {drawers.data?.map((drawer) => (
                <option key={drawer.id} value={drawer.id ?? ''}>
                  Shift {drawer.document_no} ·{' '}
                  {drawer.store_memberships?.profiles?.display_name}
                </option>
              ))}
            </Select>
            {drawers.error && <p role="alert">{drawers.error.message}</p>}
          </>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register('confirmed')} />I confirm the
          actual correction and cash restoration
        </label>
        {Object.entries(form.formState.errors).map(([key, error]) => (
          <p role="alert" className="text-danger" key={key}>
            {error?.message}
          </p>
        ))}
        <Button>Confirm expense reversal</Button>
      </fieldset>
      {mutation.storageError && (
        <p role="alert" className="text-danger">
          {mutation.storageError}
        </p>
      )}
      {mutation.pending && (
        <div className="space-y-2">
          <p>Saved reversal: {mutation.pending.reason}</p>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.retry({ onSuccess: () => form.reset() })}
          >
            Retry saved expense reversal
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
