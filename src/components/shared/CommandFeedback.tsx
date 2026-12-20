import { Button } from '@/components/ui/button';
import { CommandError } from '@/lib/command';

export function CommandFeedback({
  error,
  retry,
  pending = false,
  disabled = false,
  storageError = '',
}: {
  error: Error | null;
  retry: () => void;
  pending?: boolean;
  disabled?: boolean;
  storageError?: string;
}) {
  if (!error && !pending && !storageError) return null;
  const uncertain = error instanceof CommandError && error.uncertain;
  return (
    <div className="space-y-3">
      <p role="alert" className="text-danger">
        {uncertain
          ? 'The result is uncertain. Retry the same request before recording another transaction.'
          : (error?.message ??
            'An unconfirmed request is saved in this browser. Retry its original details before recording another transaction.')}
      </p>
      {storageError && (
        <p role="alert" className="text-danger">
          {storageError}
        </p>
      )}
      {(uncertain || pending) && (
        <Button type="button" onClick={retry} disabled={disabled}>
          Retry same request
        </Button>
      )}
    </div>
  );
}
