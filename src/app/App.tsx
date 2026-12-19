import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useOutletContext,
} from 'react-router';
import { Home, LogOut, Menu, Settings, X } from 'lucide-react';
import { Toaster } from 'sonner';
import {
  AccessGuard,
  ForgotPasswordPage,
  ResetPasswordPage,
  SessionProvider,
  SignInPage,
  useSignOut,
  type StoreAccess,
} from '@/features/auth';
import { TeamPage } from '@/features/settings';
import { Button } from '@/components/ui/button';
import { createQueryClient } from '@/lib/query-client';

export function App() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/sign-in" element={<SignInPage />} />
            <Route
              path="/auth/forgot-password"
              element={<ForgotPasswordPage />}
            />
            <Route
              path="/auth/reset-password"
              element={<ResetPasswordPage />}
            />
            <Route element={<AccessGuard />}>
              <Route element={<AppShell />}>
                <Route index element={<WorkspacePage />} />
                <Route path="/settings" element={<TeamPage />} />
                <Route
                  path="*"
                  element={
                    <main className="p-6">
                      <h1>Page not found</h1>
                      <Link to="/">Return to workspace</Link>
                    </main>
                  }
                />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster richColors />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function AppShell() {
  const access = useOutletContext<StoreAccess>();
  const logout = useSignOut();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-svh md:grid md:grid-cols-[230px_1fr]">
      <header className="flex items-center justify-between border-b border-border bg-surface p-3 md:hidden">
        <span className="font-extrabold text-primary-solid">KRUNCH</span>
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-controls="store-navigation"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </header>
      <aside
        id="store-navigation"
        className={`${open ? 'flex' : 'hidden'} flex-col border-r border-border bg-surface p-5 md:sticky md:top-0 md:flex md:h-svh`}
      >
        <p className="mb-1 text-2xl font-extrabold tracking-tight text-primary-solid">
          KRUNCH
        </p>
        <p className="mb-8 text-sm text-muted-foreground">POS & Inventory</p>
        <nav aria-label="Store navigation" className="space-y-2">
          <NavLink
            end
            to="/"
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-md px-3 ${isActive ? 'bg-primary-soft font-semibold text-primary-solid' : ''}`
            }
          >
            <Home size={18} />
            Workspace
          </NavLink>
          {access.role === 'owner' && (
            <NavLink
              to="/settings"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-md px-3 ${isActive ? 'bg-primary-soft font-semibold text-primary-solid' : ''}`
              }
            >
              <Settings size={18} />
              Team access
            </NavLink>
          )}
        </nav>
        <div className="mt-auto space-y-3 pt-8">
          <p className="text-sm capitalize">
            {access.role} · {access.storeName}
          </p>
          <Button
            variant="outline"
            className="w-full"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut size={18} />
            Sign out
          </Button>
          {logout.error && (
            <p role="alert" className="text-danger">
              {logout.error.message}
            </p>
          )}
        </div>
      </aside>
      <div className="min-w-0">
        <Outlet context={access} />
      </div>
    </div>
  );
}

function WorkspacePage() {
  const access = useOutletContext<StoreAccess>();
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">{access.storeName} workspace</h1>
        <p className="mt-2 text-muted-foreground">Signed in as {access.role}</p>
      </header>
      <section className="max-w-2xl space-y-4 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Store foundation</h2>
        <p>
          Your store account is connected. Inventory, sales and financial
          workflows are still in development.
        </p>
        {access.role === 'owner' ? (
          <>
            <p>
              Provision a confirmed cashier account in Supabase Auth, then
              configure its store access.
            </p>
            <Button asChild>
              <Link to="/settings">Manage team access</Link>
            </Button>
          </>
        ) : (
          <p>The owner will let you know when the register is ready to use.</p>
        )}
      </section>
    </main>
  );
}
