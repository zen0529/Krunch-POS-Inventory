import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { useOpenDrawers } from '@/features/register';
import { useBusiness } from '@/features/settings';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { expenseSchema } from '../schemas';
import {
  useExpenseCategories,
  usePostExpense,
  useUploadReceipt,
} from '../hooks/use-expenses';
export function ExpenseForm({ access }: { access: StoreAccess }) {
  const navigate = useNavigate();
  const mutation = usePostExpense(access);
  const [id] = useState(() => mutation.pending?.id ?? crypto.randomUUID());
  const categories = useExpenseCategories(access);
  const drawers = useOpenDrawers(access);
  const business = useBusiness(access);
  const upload = useUploadReceipt();
  const form = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      categoryId: '',
      classification: 'operating' as const,
      description: '',
      amount: '',
      method: 'Cash' as const,
      paidAt: '',
      notes: '',
      receiptPath: '',
      shiftId: '',
      confirmed: false,
    },
  });
  const { setValue } = form;
  const { isDirty } = form.formState;
  const defaultMethod =
    business.data?.default_payment_method === 'GCash' ? 'GCash' : 'Cash';
  useEffect(() => {
    if (!isDirty) setValue('method', defaultMethod);
  }, [defaultMethod, isDirty, setValue]);
  const [classificationOverridden, setClassificationOverridden] =
    useState(false);
  const categoryId = useWatch({ control: form.control, name: 'categoryId' });
  const categoryDefault = categories.data?.find(
    (category) => category.id === categoryId,
  )?.default_classification;
  useEffect(() => {
    if (
      (categoryDefault === 'capital' || categoryDefault === 'operating') &&
      !classificationOverridden
    )
      setValue('classification', categoryDefault);
  }, [categoryDefault, classificationOverridden, setValue]);
  const method = useWatch({ control: form.control, name: 'method' });
  const receipt = useWatch({ control: form.control, name: 'receiptPath' });
  const locked = mutation.locked || upload.isPending;
  return (
    <form
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(
          {
            storeId: access.storeId,
            key: crypto.randomUUID(),
            id,
            input: {
              ...input,
              paidAt: input.paidAt ? `${input.paidAt}:00+08:00` : 'now',
              shiftId:
                input.method === 'Cash' && input.shiftId ? input.shiftId : null,
            },
          },
          { onSuccess: () => navigate(`/expenses/${id}`) },
        ),
      )}
    >
      <h2 className="text-xl font-bold">Record expense</h2>
      <p className="text-sm text-muted-foreground">
        Inventory purchases belong in Purchases. Inventory waste is recorded
        through stock movements.
      </p>
      <fieldset disabled={locked} className="space-y-3">
        <label className="block">
          Expense description
          <Input {...form.register('description')} />
        </label>
        <label htmlFor="expense-category" className="block">
          Expense category
        </label>
        <Select id="expense-category" {...form.register('categoryId')}>
          <option value="">Choose category</option>
          {categories.data
            ?.filter((category) => category.active)
            .map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
        </Select>
        {categories.error && <p role="alert">{categories.error.message}</p>}
        <label htmlFor="expense-classification" className="block">
          Classification
        </label>
        <Select
          id="expense-classification"
          {...form.register('classification', {
            onChange: () => {
              setClassificationOverridden(true);
            },
          })}
        >
          <option value="operating">Operating</option>
          <option value="capital">Capital / equipment</option>
        </Select>
        <label className="block">
          Paid amount (PHP)
          <Input inputMode="decimal" {...form.register('amount')} />
        </label>
        <label htmlFor="expense-method" className="block">
          Expense payment method
        </label>
        <Select id="expense-method" {...form.register('method')}>
          <option>Cash</option>
          <option>GCash</option>
          <option>Other</option>
        </Select>
        <label className="block">
          Paid at (Asia/Manila, optional)
          <Input type="datetime-local" {...form.register('paidAt')} />
        </label>
        <p className="text-sm text-muted-foreground">
          Leave blank to use the server posting time. Record historical dates
          only when they reflect the actual payment.
        </p>
        {method === 'Cash' && (
          <>
            <label htmlFor="expense-drawer" className="block">
              Actual cash source
            </label>
            <Select id="expense-drawer" {...form.register('shiftId')}>
              <option value="">Outside the drawer</option>
              {drawers.data?.map((drawer) => (
                <option key={drawer.id} value={drawer.id ?? ''}>
                  Shift {drawer.document_no} ·{' '}
                  {drawer.store_memberships?.profiles?.display_name}
                </option>
              ))}
            </Select>
            {drawers.error && <p role="alert">{drawers.error.message}</p>}
            <p className="text-sm text-muted-foreground">
              Link a drawer only if cash actually left it. Do not add a separate
              pay-out.
            </p>
          </>
        )}
        <label className="block">
          Expense notes
          <Input {...form.register('notes')} />
        </label>
        <label className="block">
          Receipt (JPEG, PNG, WebP or PDF, up to 5 MB)
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file)
                upload.mutate(
                  { storeId: access.storeId, expenseId: id, file },
                  { onSuccess: (path) => form.setValue('receiptPath', path) },
                );
            }}
          />
        </label>
        {upload.isPending && <p role="status">Uploading private receipt…</p>}
        {upload.error && (
          <p role="alert" className="text-danger">
            {upload.error.message}
          </p>
        )}
        {receipt && <p>Private receipt attached.</p>}
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register('confirmed')} />I confirm
          this actual business payment
        </label>
        {Object.entries(form.formState.errors).map(([key, error]) => (
          <p role="alert" className="text-danger" key={key}>
            {error?.message}
          </p>
        ))}
        <Button>Post expense</Button>
      </fieldset>
      {mutation.storageError && (
        <p role="alert" className="text-danger">
          {mutation.storageError}
        </p>
      )}
      {mutation.pending && (
        <div className="space-y-2">
          <p>
            Saved expense: {mutation.pending.input.description} · ₱
            {mutation.pending.input.amount}
          </p>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => {
              const savedId = mutation.pending?.id;
              mutation.retry({
                onSuccess: () => navigate(`/expenses/${savedId}`),
              });
            }}
          >
            Retry saved expense
          </Button>
        </div>
      )}
      <CommandFeedback
        error={mutation.error}
        retry={() => {
          const savedId = mutation.pending?.id;
          mutation.retry({ onSuccess: () => navigate(`/expenses/${savedId}`) });
        }}
      />
    </form>
  );
}
