import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { businessSchema } from '../schemas';
import { useSaveBusiness, useUploadStoreLogo } from '../hooks/use-business';

export function BusinessForm({
  access,
  initial,
  onSaved = () => {},
}: {
  access: StoreAccess;
  initial: Tables<'stores'> & { logoUrl: string };
  onSaved?: () => void;
}) {
  const [snapshot] = useState(initial);
  const mutation = useSaveBusiness(access),
    upload = useUploadStoreLogo();
  const form = useForm({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: snapshot.name,
      email: snapshot.contact_email ?? '',
      phone: snapshot.contact_phone ?? '',
      address: snapshot.address ?? '',
      receiptHeader: snapshot.receipt_header,
      receiptFooter: snapshot.receipt_footer,
      logoPath: snapshot.logo_path,
      defaultPaymentMethod: snapshot.default_payment_method as 'Cash' | 'GCash',
    },
  });
  const locked =
    mutation.isPending ||
    upload.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <form
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(
          {
            storeId: access.storeId,
            key: crypto.randomUUID(),
            version: snapshot.settings_version,
            input,
          },
          { onSuccess: onSaved },
        ),
      )}
    >
      <h2 className="text-xl font-semibold">Business profile and receipts</h2>
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['name', 'Business name'],
            ['email', 'Business email'],
            ['phone', 'Business phone'],
            ['address', 'Business address'],
            ['receiptHeader', 'Receipt header'],
            ['receiptFooter', 'Receipt footer'],
          ] as const
        ).map(([name, label]) => (
          <label key={name}>
            {label}
            {name === 'address' ||
            name === 'receiptHeader' ||
            name === 'receiptFooter' ? (
              <Textarea {...form.register(name)} />
            ) : (
              <Input {...form.register(name)} />
            )}
            <span className="text-sm text-danger">
              {form.formState.errors[name]?.message}
            </span>
          </label>
        ))}
        <label>
          Default payment method
          <Select
            aria-label="Default payment method"
            {...form.register('defaultPaymentMethod')}
          >
            <option value="Cash">Cash</option>
            <option value="GCash">GCash</option>
          </Select>
        </label>
        <label>
          Store logo (JPEG, PNG or WebP, up to 5 MB)
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file)
                upload.mutate(
                  { storeId: access.storeId, file },
                  {
                    onSuccess: (path) => {
                      form.setValue('logoPath', path, { shouldDirty: true });
                      form.clearErrors('logoPath');
                    },
                  },
                );
            }}
          />
        </label>
        {snapshot.logo_path && (
          <img
            className="h-20 w-32 object-contain"
            src={snapshot.logoUrl}
            alt="Current store logo"
          />
        )}
        {upload.isSuccess && (
          <p role="status">New logo uploaded. Save the profile to apply it.</p>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => form.setValue('logoPath', '', { shouldDirty: true })}
        >
          Use text branding
        </Button>
        <Button>Save business settings</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (
              window.confirm(
                'Discard unsaved profile edits and reload saved settings?',
              )
            )
              window.location.reload();
          }}
        >
          Reload saved profile
        </Button>
      </fieldset>
      <p className="text-sm text-muted-foreground">
        PHP · Asia/Manila. New orders capture the receipt profile at checkout.
        Verify actual prices, measured yields and opening stock before launch.
      </p>
      {upload.error && (
        <p role="alert" className="text-danger">
          {upload.error.message}
        </p>
      )}
      <CommandFeedback
        error={mutation.error}
        retry={() => {
          if (mutation.variables)
            mutation.mutate(mutation.variables, { onSuccess: onSaved });
        }}
      />
    </form>
  );
}
