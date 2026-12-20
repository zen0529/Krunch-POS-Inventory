import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supplierSchema, type SupplierInput } from '../schemas';
import { useSaveSupplier } from '../hooks/use-suppliers';

export function SupplierEditor({
  access,
  id,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  id?: string;
  initial?: SupplierInput;
  onSaved: () => void;
}) {
  const [supplierId] = useState(() => id ?? crypto.randomUUID());
  const mutation = useSaveSupplier(access);
  const form = useForm<SupplierInput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: initial ?? {
      name: '',
      contact: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      active: true,
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((supplier) =>
        mutation.mutate(
          { storeId: access.storeId, supplierId, supplier },
          {
            onSuccess: () => {
              toast.success('Supplier saved.');
              onSaved();
            },
          },
        ),
      )}
    >
      <fieldset
        disabled={mutation.isPending}
        className="grid gap-4 sm:grid-cols-2"
      >
        {(
          ['name', 'contact', 'phone', 'email', 'address', 'notes'] as const
        ).map((field) => (
          <label key={field} className="capitalize">
            {field === 'contact' ? 'Contact person' : field}
            <Input
              {...form.register(field)}
              type={field === 'email' ? 'email' : 'text'}
            />
            <span className="text-sm text-danger">
              {form.formState.errors[field]?.message}
            </span>
          </label>
        ))}
        <label className="flex items-center gap-3">
          <input type="checkbox" {...form.register('active')} />
          Active supplier
        </label>
        {mutation.error && (
          <p role="alert" className="text-danger sm:col-span-2">
            {mutation.error.message}
          </p>
        )}
        <Button className="justify-self-start">
          {mutation.isPending ? 'Saving…' : 'Save supplier'}
        </Button>
      </fieldset>
    </form>
  );
}
