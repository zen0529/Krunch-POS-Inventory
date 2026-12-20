import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { openingSchema } from '../schemas';
import type { useOpenShift } from '../hooks/use-register';
export function OpenShiftForm({
  storeId,
  mutation,
  hasOpen,
  locked,
  onSaved,
}: {
  storeId: string;
  mutation: ReturnType<typeof useOpenShift>;
  hasOpen: boolean;
  locked: boolean;
  onSaved: (id: string) => void;
}) {
  const form = useForm({
    resolver: zodResolver(openingSchema),
    defaultValues: { opening: '' },
  });
  if (
    hasOpen &&
    !mutation.isPending &&
    !mutation.pending &&
    !mutation.storageError
  )
    return null;
  return (
    <form
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
      onSubmit={form.handleSubmit((input) => {
        if (window.confirm('Open your drawer with this counted starting cash?'))
          mutation.mutate(
            { storeId, key: crypto.randomUUID(), ...input },
            { onSuccess: (data) => onSaved(data.id) },
          );
      })}
    >
      <h2 className="text-xl font-bold">Open your drawer</h2>
      <fieldset disabled={locked} className="space-y-3">
        <label className="block">
          Counted starting cash (PHP)
          <Input inputMode="decimal" {...form.register('opening')} />
          <span className="text-danger">
            {form.formState.errors.opening?.message}
          </span>
        </label>
        <Button>Open shift</Button>
      </fieldset>
      <CommandFeedback
        error={mutation.error}
        pending={!!mutation.pending}
        disabled={mutation.isPending}
        storageError={mutation.storageError}
        retry={() => {
          mutation.retry({
            onSuccess: (data) => onSaved(data.id),
          });
        }}
      />
    </form>
  );
}
