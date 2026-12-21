import { lazy, Suspense, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useOutletContext,
  useLocation,
} from 'react-router';
import {
  Home,
  LogOut,
  Menu,
  Settings,
  Package,
  ShoppingCart,
  UtensilsCrossed,
  BookOpen,
  Layers,
  Banknote,
  X,
} from 'lucide-react';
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
import { Button } from '@/components/ui/button';
import { createQueryClient } from '@/lib/query-client';
import { RouteBoundary } from './RouteBoundary';

const TeamPage = lazy(() =>
  import('@/features/settings').then((module) => ({
    default: module.TeamPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings').then((module) => ({
    default: module.SettingsPage,
  })),
);
const InventoryPage = lazy(() =>
  import('@/features/inventory').then((module) => ({
    default: module.InventoryPage,
  })),
);
const ItemPage = lazy(() =>
  import('@/features/inventory').then((module) => ({
    default: module.ItemPage,
  })),
);
const PurchasesPage = lazy(() =>
  import('@/features/purchases').then((module) => ({
    default: module.PurchasesPage,
  })),
);
const PurchasePage = lazy(() =>
  import('@/features/purchases').then((module) => ({
    default: module.PurchasePage,
  })),
);
const SuppliersPage = lazy(() =>
  import('@/features/suppliers').then((module) => ({
    default: module.SuppliersPage,
  })),
);
const MenuPage = lazy(() =>
  import('@/features/catalog').then((module) => ({ default: module.MenuPage })),
);
const RecipesPage = lazy(() =>
  import('@/features/recipes').then((module) => ({
    default: module.RecipesPage,
  })),
);
const ProductionPage = lazy(() =>
  import('@/features/production').then((module) => ({
    default: module.ProductionPage,
  })),
);
const RegisterPage = lazy(() =>
  import('@/features/register').then((module) => ({
    default: module.RegisterPage,
  })),
);
const PosPage = lazy(() =>
  import('@/features/pos').then((module) => ({ default: module.PosPage })),
);
const OrdersPage = lazy(() =>
  import('@/features/orders').then((module) => ({
    default: module.OrdersPage,
  })),
);
const KitchenPage = lazy(() =>
  import('@/features/orders').then((module) => ({
    default: module.KitchenPage,
  })),
);
const OrderPage = lazy(() =>
  import('@/features/orders').then((module) => ({ default: module.OrderPage })),
);
const ExpensesPage = lazy(() =>
  import('@/features/expenses').then((module) => ({
    default: module.ExpensesPage,
  })),
);
const ExpensePage = lazy(() =>
  import('@/features/expenses').then((module) => ({
    default: module.ExpensePage,
  })),
);
const ExpenseCategoriesPage = lazy(() =>
  import('@/features/expenses').then((module) => ({
    default: module.ExpenseCategoriesPage,
  })),
);
const ReportsPage = lazy(() =>
  import('@/features/reports').then((module) => ({
    default: module.ReportsPage,
  })),
);
const OverviewPage = lazy(() =>
  import('@/features/dashboard').then((module) => ({
    default: module.OverviewPage,
  })),
);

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
                <Route path="/overview" element={<OverviewPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/team" element={<TeamPage />} />
                <Route
                  path="/settings/expense-categories"
                  element={<ExpenseCategoriesPage />}
                />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/inventory/:itemId" element={<ItemPage />} />
                <Route path="/purchases" element={<PurchasesPage />} />
                <Route
                  path="/purchases/:purchaseId"
                  element={<PurchasePage />}
                />
                <Route path="/suppliers" element={<SuppliersPage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/recipes" element={<RecipesPage />} />
                <Route path="/recipes/:recipeId" element={<RecipesPage />} />
                <Route path="/production" element={<ProductionPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/pos" element={<PosPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/kitchen" element={<KitchenPage />} />
                <Route path="/orders/:orderId" element={<OrderPage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/expenses/:expenseId" element={<ExpensePage />} />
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
  const location = useLocation();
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
        className={`${open ? 'flex' : 'hidden'} flex-col border-r border-border bg-surface p-5 md:sticky md:top-0 md:flex md:h-svh md:overflow-y-auto`}
      >
        <p className="mb-1 text-2xl font-extrabold tracking-tight text-primary-solid">
          KRUNCH
        </p>
        <p className="mb-8 text-sm text-muted-foreground">POS & Inventory</p>
        <nav aria-label="Store navigation" className="space-y-2">
          {[
            { label: 'Overview', to: '/overview', Icon: Home, ownerOnly: true },
            { label: 'POS', to: '/pos', Icon: ShoppingCart, ownerOnly: false },
            {
              label: 'Kitchen',
              to: '/kitchen',
              Icon: UtensilsCrossed,
              ownerOnly: false,
            },
            {
              label: 'Orders',
              to: '/orders',
              Icon: BookOpen,
              ownerOnly: false,
            },
            {
              label: 'Inventory',
              to: '/inventory',
              Icon: Package,
              ownerOnly: true,
            },
            {
              label: 'Purchases',
              to: '/purchases',
              Icon: ShoppingCart,
              ownerOnly: true,
            },
            {
              label: 'Menu',
              to: '/menu',
              Icon: UtensilsCrossed,
              ownerOnly: true,
            },
            {
              label: 'Recipes',
              to: '/recipes',
              Icon: BookOpen,
              ownerOnly: true,
            },
            {
              label: 'Production',
              to: '/production',
              Icon: Layers,
              ownerOnly: true,
            },
            {
              label: 'Expenses',
              to: '/expenses',
              Icon: Banknote,
              ownerOnly: true,
            },
            {
              label: 'Register',
              to: '/register',
              Icon: Banknote,
              ownerOnly: false,
            },
            {
              label: 'Reports',
              to: '/reports',
              Icon: BookOpen,
              ownerOnly: true,
            },
            {
              label: 'Settings',
              to: '/settings',
              Icon: Settings,
              ownerOnly: true,
            },
            { label: 'Workspace', to: '/', Icon: Home, ownerOnly: false },
          ]
            .filter((item) =>
              access.role === 'kitchen'
                ? item.to === '/kitchen'
                : (!item.ownerOnly || access.role === 'owner') &&
                  (item.to !== '/kitchen' || access.role === 'owner'),
            )
            .map(({ label, to, Icon }) => (
              <NavLink
                key={to}
                end={to === '/'}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-md px-3 ${isActive ? 'bg-primary-soft font-semibold text-primary-solid' : ''}`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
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
        <RouteBoundary key={location.pathname}>
          <Suspense
            fallback={
              <p role="status" className="p-6">
                Loading page…
              </p>
            }
          >
            <Outlet context={access} />
          </Suspense>
        </RouteBoundary>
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
        <h2 className="text-lg font-semibold">Daily operations</h2>
        <p>
          Open your register before accepting payments. Review completed orders
          and reconcile physical cash at the end of your shift.
        </p>
        {access.role === 'owner' ? (
          <>
            <Button asChild>
              <Link to="/overview">Open overview</Link>
            </Button>
            <Button asChild>
              <Link to="/settings/team">Manage team access</Link>
            </Button>
          </>
        ) : (
          <Button asChild>
            <Link to="/pos">Open POS</Link>
          </Button>
        )}
      </section>
    </main>
  );
}
