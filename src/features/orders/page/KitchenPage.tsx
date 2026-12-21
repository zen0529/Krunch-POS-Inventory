import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useKitchenOrders } from '../hooks/use-kitchen-orders';
import { useKitchenRealtime } from '../hooks/use-kitchen-realtime';
import { KitchenOrderCard } from '../components/KitchenOrderCard';
import { KitchenAccessError } from '../supabase/kitchen';
const manilaDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

export function KitchenPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner' && access.role !== 'kitchen')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Kitchen access required</h1>
      </main>
    );
  return (
    <KitchenBoard
      access={access}
      key={`${access.storeId}:${access.userId}:${access.role}`}
    />
  );
}
function KitchenBoard({ access }: { access: StoreAccess }) {
  const [today, setToday] = useState(manilaDate);
  const [date, setDate] = useState(manilaDate);
  const [page, setPage] = useState(0);
  const { status, arrival } = useKitchenRealtime(access);
  const [seenArrival, setSeenArrival] = useState(0);
  const query = useKitchenOrders(access, date, page);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(manilaDate()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const blocked = query.error instanceof KitchenAccessError;
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Kitchen orders</h1>
        <p className="text-muted-foreground">
          Committed orders · Asia/Manila · newest first
        </p>
      </header>
      <p role="status">
        {blocked
          ? 'Access unavailable'
          : status === 'live'
            ? 'Live'
            : status === 'connecting'
              ? 'Connecting'
              : 'Updates interrupted — displayed orders may be out of date.'}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label>
          Business date
          <Input
            type="date"
            value={date}
            onChange={(event) => {
              if (event.target.value) {
                setDate(event.target.value);
                setPage(0);
                setSeenArrival(arrival);
              }
            }}
          />
        </label>
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Refresh orders
        </Button>
        {date !== today && (
          <Button
            variant="outline"
            onClick={() => {
              setDate(today);
              setPage(0);
              setSeenArrival(arrival);
            }}
          >
            View today
          </Button>
        )}
        {date === today && page > 0 && arrival > seenArrival && (
          <Button
            onClick={() => {
              setPage(0);
              setSeenArrival(arrival);
            }}
          >
            New orders — view latest
          </Button>
        )}
      </div>
      {query.isPending && <p role="status">Loading kitchen orders…</p>}
      {query.isFetching && !query.isPending && (
        <p role="status">Refreshing orders…</p>
      )}
      {query.error && (
        <p role="alert" className="text-danger">
          {query.error.message}
        </p>
      )}
      {!blocked && (
        <>
          {query.data && (
            <p>
              {query.data.total} orders for {date}
            </p>
          )}
          {query.data && !query.data.rows.length && (
            <p>No orders on this page for the selected date.</p>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {query.data?.rows.map((order) => (
              <KitchenOrderCard key={order.id} order={order} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              disabled={page === 0 || query.isFetching}
              onClick={() => {
                setPage(page - 1);
                setSeenArrival(arrival);
              }}
            >
              Previous page
            </Button>
            <span>Page {page + 1}</span>
            <Button
              variant="outline"
              disabled={
                !query.data ||
                (page + 1) * 20 >= query.data.total ||
                query.isFetching
              }
              onClick={() => {
                setPage(page + 1);
                setSeenArrival(arrival);
              }}
            >
              Next page
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
