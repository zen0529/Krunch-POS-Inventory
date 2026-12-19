import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, Link } from 'react-router';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { signInSchema } from '../schemas';
import { useSignIn } from '../hooks/use-auth-actions';
import { useSession } from '../hooks/session-context';

export function SignInPage() {
  const { session, loading } = useSession();
  const login = useSignIn();
  const [visible, setVisible] = useState(false);
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  if (loading)
    return (
      <p role="status" className="p-6">
        Restoring session…
      </p>
    );
  if (session) return <Navigate to="/" replace />;
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section
        className="hidden flex-col justify-center gap-6 bg-primary-soft p-16 lg:flex"
        aria-label="Krunch"
      >
        <span className="text-4xl font-extrabold tracking-tight text-primary-solid">
          KRUNCH
        </span>
        <h1 className="max-w-md text-4xl font-semibold leading-tight">
          Your kitchen.
          <br />
          Your daily operations.
        </h1>
        <p className="max-w-sm text-muted-foreground">
          One place for your store’s stock, orders and daily records.
        </p>
      </section>
      <section className="flex items-center justify-center bg-surface p-6 sm:p-12">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-3">
            <LockKeyhole className="text-primary-solid" aria-hidden="true" />
            <p className="font-bold tracking-widest text-primary-solid">
              KRUNCH
            </p>
            <h2 className="text-3xl font-bold">Sign in to Krunch</h2>
            <p className="text-muted-foreground">
              Use the account provided by your store owner.
            </p>
          </div>
          <form
            className="space-y-5"
            onSubmit={form.handleSubmit((input) => login.mutate(input))}
          >
            <div className="space-y-2">
              <label htmlFor="email">Email address</label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                aria-invalid={!!form.formState.errors.email}
                aria-describedby="email-error"
                {...form.register('email')}
              />
              <p id="email-error" className="text-sm text-danger">
                {form.formState.errors.email?.message}
              </p>
            </div>
            <div className="space-y-2">
              <label htmlFor="password">Password</label>
              <div className="flex gap-2">
                <Input
                  id="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={!!form.formState.errors.password}
                  aria-describedby="password-error"
                  {...form.register('password')}
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
              <p id="password-error" className="text-sm text-danger">
                {form.formState.errors.password?.message}
              </p>
            </div>
            {login.error && (
              <p role="alert" className="text-danger">
                {login.error.message}
              </p>
            )}
            <Button className="w-full" disabled={login.isPending}>
              {login.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
          <Link
            className="text-primary-solid underline"
            to="/auth/forgot-password"
          >
            Forgot password?
          </Link>
        </div>
      </section>
    </main>
  );
}
