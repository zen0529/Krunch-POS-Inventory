import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { emailSchema, passwordSchema } from '../schemas';
import { useRequestReset, useUpdatePassword } from '../hooks/use-auth-actions';
import { useSession } from '../hooks/session-context';

export function ForgotPasswordPage() {
  const mutation = useRequestReset();
  const form = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });
  return (
    <main className="mx-auto max-w-md space-y-5 p-6 pt-20">
      <h1 className="text-2xl font-bold">Reset your password</h1>
      <p>
        We’ll send a reset link if the account can receive password reset
        emails.
      </p>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((input) => mutation.mutate(input))}
      >
        <label htmlFor="reset-email">Email address</label>
        <Input
          id="reset-email"
          type="email"
          autoComplete="email"
          {...form.register('email')}
        />
        <p className="text-danger">{form.formState.errors.email?.message}</p>
        <Button disabled={mutation.isPending}>Send reset link</Button>
      </form>
      {mutation.isSuccess && (
        <p role="status">Check your email for a reset link.</p>
      )}
      {mutation.error && (
        <p role="alert" className="text-danger">
          {mutation.error.message}
        </p>
      )}
      <p>
        <Link className="underline" to="/sign-in">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}
export function ResetPasswordPage() {
  const { session, loading } = useSession();
  const mutation = useUpdatePassword();
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  });
  if (loading)
    return (
      <p role="status" className="p-6">
        Checking reset link…
      </p>
    );
  if (!session)
    return (
      <main className="p-6">
        <h1 className="text-2xl">Reset link expired or unavailable</h1>
        <Link className="underline" to="/auth/forgot-password">
          Request another reset link
        </Link>
      </main>
    );
  return (
    <main className="mx-auto max-w-md space-y-5 p-6 pt-20">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((input) =>
          mutation.mutate(input, {
            onSuccess: () => {
              form.reset();
              toast.success('Password updated.');
            },
          }),
        )}
      >
        <label htmlFor="new-password">New password</label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          {...form.register('password')}
        />
        <p className="text-danger">{form.formState.errors.password?.message}</p>
        <Button disabled={mutation.isPending}>Update password</Button>
      </form>
      {mutation.error && (
        <p role="alert" className="text-danger">
          {mutation.error.message}
        </p>
      )}
      {mutation.isSuccess && <p role="status">Password updated.</p>}
      <p>
        <Link className="underline" to="/">
          Continue to store
        </Link>
      </p>
    </main>
  );
}
