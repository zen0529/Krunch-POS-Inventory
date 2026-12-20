import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useBusiness } from '../hooks/use-business';
import { BusinessForm } from '../components/BusinessForm';
export function SettingsPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerSettings key={`${access.storeId}:${access.userId}`} access={access} />
  ) : (
    <main className="p-6">
      <h1>Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerSettings({ access }: { access: StoreAccess }) {
  const query = useBusiness(access);
  const [revision, setRevision] = useState(0);
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Actual store details, receipt branding and operating defaults.
        </p>
      </header>
      <nav className="flex flex-wrap gap-4" aria-label="Settings sections">
        <Link className="text-primary-solid underline" to="/settings/team">
          Team access
        </Link>
        <Link
          className="text-primary-solid underline"
          to="/settings/expense-categories"
        >
          Expense categories
        </Link>
        <Link className="text-primary-solid underline" to="/inventory">
          Manage item thresholds and opening stock
        </Link>
        <Link className="text-primary-solid underline" to="/menu">
          Configure menu and prices
        </Link>
      </nav>
      {query.isPending && <p role="status">Loading business settings…</p>}
      {query.error && (
        <div>
          <p role="alert">{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Reload settings
          </Button>
        </div>
      )}
      {query.data && (
        <BusinessForm
          key={`${access.storeId}:${revision}`}
          access={access}
          initial={query.data}
          onSaved={() => setRevision(revision + 1)}
        />
      )}
    </main>
  );
}
