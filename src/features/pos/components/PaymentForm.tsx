import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { moneyMinor, paymentSchema } from '../utils/checkout';
import type { z } from 'zod';
const currency = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
export function PaymentForm({
  owner,
  subtotal,
  disabled,
  onSubmit,
  defaultMethod = 'Cash',
}: {
  owner: boolean;
  subtotal: number;
  disabled: boolean;
  onSubmit: (input: z.infer<typeof paymentSchema>) => void;
  defaultMethod?: 'Cash' | 'GCash';
}) {
  const form = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      orderType: 'pickup' as const,
      notes: '',
      discount: '0',
      method: defaultMethod,
      tendered: '0',
      reference: '',
      received: false,
    },
  });
  const { setValue } = form;
  const { isDirty } = form.formState;
  useEffect(() => {
    if (!isDirty) setValue('method', defaultMethod);
  }, [defaultMethod, isDirty, setValue]);
  const values = useWatch({ control: form.control });
  const discountText = values.discount ?? '0';
  const tenderedText = values.tendered ?? '0';
  const discount = /^\d{1,12}(\.\d{1,2})?$/.test(discountText)
    ? moneyMinor(discountText)
    : 0;
  const tendered = /^\d{1,12}(\.\d{1,2})?$/.test(tenderedText)
    ? moneyMinor(tenderedText)
    : 0;
  const due = Math.max(0, subtotal - discount);
  return (
    <form
      className="space-y-3"
      onSubmit={form.handleSubmit((input) => {
        if (discount > subtotal) {
          form.setError('discount', {
            message: 'Discount exceeds the subtotal.',
          });
          return;
        }
        if (input.method === 'Cash' && tendered < due) {
          form.setError('tendered', {
            message: 'Tendered cash must cover the amount due.',
          });
          return;
        }
        onSubmit(input);
      })}
    >
      <fieldset disabled={disabled} className="space-y-3">
        <label className="block" htmlFor="checkout-order-type">
          Order type
          <select
            id="checkout-order-type"
            className="block min-h-11 w-full rounded-md border border-border bg-surface p-2"
            {...form.register('orderType')}
          >
            <option value="pickup">Pickup</option>
            <option value="delivery">Delivery</option>
            <option value="dine-in">Dine-in</option>
          </select>
        </label>
        <label className="block">
          Order notes
          <Input {...form.register('notes')} />
        </label>
        {owner && (
          <label className="block">
            Discount (PHP)
            <Input inputMode="decimal" {...form.register('discount')} />
          </label>
        )}
        <p>Subtotal: {currency.format(subtotal / 100)}</p>
        <p className="text-xl font-bold">
          Amount due: {currency.format(due / 100)}
        </p>
        <label className="block" htmlFor="checkout-payment-method">
          Payment method
          <select
            id="checkout-payment-method"
            aria-label="Payment method"
            className="block min-h-11 w-full rounded-md border border-border bg-surface p-2"
            {...form.register('method')}
          >
            <option>Cash</option>
            <option>GCash</option>
          </select>
        </label>
        {values.method === 'Cash' ? (
          <>
            <label className="block">
              Cash tendered (PHP)
              <Input inputMode="decimal" {...form.register('tendered')} />
            </label>
            <p>Change: {currency.format(Math.max(0, tendered - due) / 100)}</p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Check actual receipt in your GCash account. This records payment;
              it does not verify or transfer money.
            </p>
            <label className="block">
              GCash reference (optional)
              <Input {...form.register('reference')} />
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" {...form.register('received')} />I
              confirmed actual GCash receipt
            </label>
          </>
        )}
        {Object.entries(form.formState.errors).map(([key, error]) => (
          <p role="alert" key={key} className="text-danger">
            {error?.message}
          </p>
        ))}
        <Button className="min-h-12 w-full">Confirm paid order</Button>
      </fieldset>
    </form>
  );
}
