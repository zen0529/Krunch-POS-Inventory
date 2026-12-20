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
import { paymentSchema, type PaymentInput } from '../schemas';
import { useRecordPayment } from '../hooks/use-purchases';

export function SupplierPayment({
  access,
  enabled = true,
  purchaseId,
}: {
  access: StoreAccess;
  enabled?: boolean;
  purchaseId: string;
}) {
  const mutation = useRecordPayment(access);
  const form = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: '',
      kind: 'payment',
      method: 'Cash',
      reference: '',
      reason: '',
    },
  });
  const business = useBusiness(access);
  const defaultMethod =
    business.data?.default_payment_method === 'GCash' ? 'GCash' : 'Cash';
  const { setValue } = form;
  const { isDirty } = form.formState;
  useEffect(() => {
    if (!isDirty) setValue('method', defaultMethod);
  }, [defaultMethod, isDirty, setValue]);
  const done = () => {
    toast.success('Supplier money movement recorded.');
    form.reset();
  };
  if (!enabled && !mutation.pending && !mutation.storageError) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((payment) => {
        if (
          window.confirm(
            'Confirm this money was actually paid or the supplier refund was actually received?',
          )
        )
          mutation.mutate(
            {
              storeId: access.storeId,
              purchaseId,
              key: crypto.randomUUID(),
              payment,
            },
            { onSuccess: done },
          );
      })}
    >
      <h2 className="text-lg font-semibold">Supplier payment / refund</h2>
      <p className="text-sm text-muted-foreground">
        A payment settles outstanding debt. A received refund settles supplier
        credit. This records an actual transfer; it does not send money.
      </p>
      <fieldset
        disabled={mutation.locked || !enabled}
        className="grid gap-4 sm:grid-cols-2"
      >
        <label>
          Money movement
          <Select {...form.register('kind')}>
            <option value="payment">Payment to supplier</option>
            <option value="refund">Refund received from supplier</option>
          </Select>
        </label>
        <label>
          Amount (PHP)
          <Input inputMode="decimal" {...form.register('amount')} />
          <span className="text-sm text-danger">
            {form.formState.errors.amount?.message}
          </span>
        </label>
        <label>
          Method
          <Select {...form.register('method')}>
            <option>Cash</option>
            <option>GCash</option>
            <option>Other</option>
          </Select>
        </label>
        <label>
          Payment reference
          <Input {...form.register('reference')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reference?.message}
          </span>
        </label>
        <label className="sm:col-span-2">
          Payment reason
          <Input {...form.register('reason')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <Button className="justify-self-start">
          {mutation.isPending ? 'Recording…' : 'Record supplier payment'}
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
