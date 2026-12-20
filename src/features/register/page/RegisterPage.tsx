import { useState } from 'react';
import { useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import {
  useOwnShift,
  useShifts,
  useShift,
  useRegisterMovements,
  useOpenShift,
  useCloseShift,
  usePostRegisterMovement,
} from '../hooks/use-register';
import { OpenShiftForm } from '../components/OpenShiftForm';
import { CloseShiftForm } from '../components/CloseShiftForm';
import { CashMovementForm } from '../components/CashMovementForm';
import { CashLedger, ShiftHistory } from '../components/RegisterTables';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
export function RegisterPage() {
  const access = useOutletContext<StoreAccess>();
  const [page, setPage] = useState(0);
  const [movementPage, setMovementPage] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const own = useOwnShift(access);
  const history = useShifts(access, page);
  const id = selectedId || own.data?.id || '';
  const detail = useShift(access, id);
  const movements = useRegisterMovements(access, id, movementPage);
  const opening = useOpenShift(access);
  const closing = useCloseShift(access);
  const cash = usePostRegisterMovement(access);
  const locked = [opening, closing, cash].some((mutation) => mutation.locked);
  const shift = detail.data;
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Cash register</h1>
        <p className="mt-2 text-muted-foreground">
          Count the drawer, record actual cash movements and reconcile your
          shift.
        </p>
      </header>
      {(own.isFetching || history.isFetching || (id && detail.isFetching)) && (
        <p role="status">Refreshing register…</p>
      )}
      {[own.error, history.error, detail.error, movements.error]
        .filter((error) => error)
        .map((error, index) => (
          <p key={index} role="alert" className="text-danger">
            {error?.message}
          </p>
        ))}
      {(own.error || history.error || detail.error || movements.error) && (
        <Button
          onClick={() => {
            void own.refetch();
            void history.refetch();
            if (id) {
              void detail.refetch();
              void movements.refetch();
            }
          }}
        >
          Retry register
        </Button>
      )}
      {
        <CommandFeedback
          error={closing.error}
          pending={!!closing.pending}
          disabled={closing.isPending}
          storageError={closing.storageError}
          retry={() =>
            closing.retry({
              onSuccess: () => setSelectedId(closing.pending?.shiftId ?? ''),
            })
          }
        />
      }
      {
        <CommandFeedback
          error={cash.error}
          pending={!!cash.pending}
          disabled={cash.isPending}
          storageError={cash.storageError}
          retry={() => {
            const savedId = cash.pending?.shiftId;
            cash.retry({
              onSuccess: () => {
                if (savedId) setSelectedId(savedId);
              },
            });
          }}
        />
      }
      {own.data !== undefined && (
        <OpenShiftForm
          storeId={access.storeId}
          mutation={opening}
          hasOpen={!!own.data}
          locked={locked}
          onSaved={(newId) => {
            setSelectedId(newId);
            setMovementPage(0);
          }}
        />
      )}
      {own.data && id !== own.data.id && (
        <Button
          variant="outline"
          disabled={locked}
          onClick={() => {
            setSelectedId(own.data!.id!);
            setMovementPage(0);
          }}
        >
          View your current drawer
        </Button>
      )}
      {shift && (
        <section className="space-y-5" aria-label="Shift detail">
          <div className="space-y-2 rounded-lg border border-border bg-surface p-5">
            <h2 className="text-xl font-bold">
              Shift {shift.document_no} · {shift.status}
            </h2>
            <p>
              Cashier:{' '}
              {shift.store_memberships?.profiles?.display_name ??
                shift.cashier_id}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {(
              [
                ['Opening cash', shift.opening_minor],
                ['Cash sales', shift.cash_sales_minor],
                ['Recorded GCash sales', shift.gcash_sales_minor],
                ['Cash refunds', shift.cash_refunds_minor],
                ['Pay-ins', shift.pay_ins_minor],
                ['Pay-outs', shift.pay_outs_minor],
                ['Expected drawer cash', shift.current_expected_minor],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-border bg-surface p-4"
              >
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-xl font-bold">
                  {peso.format((value ?? 0) / 100)}
                </p>
              </div>
            ))}
          </div>
          {shift.status === 'closed' && (
            <section className="space-y-2 rounded-lg border border-border bg-surface p-5">
              <h3 className="font-bold">Immutable closing count</h3>
              <p>Counted: {peso.format((shift.counted_minor ?? 0) / 100)}</p>
              <p>
                Difference: {peso.format((shift.difference_minor ?? 0) / 100)}
              </p>
              <p>{shift.discrepancy_note}</p>
            </section>
          )}
          {shift.cashier_id === access.userId && (
            <CloseShiftForm
              key={id}
              storeId={access.storeId}
              shiftId={id}
              expected={shift.current_expected_minor ?? 0}
              closed={shift.status === 'closed'}
              mutation={closing}
              locked={locked}
              onSaved={() => setSelectedId(id)}
            />
          )}
          {access.role === 'owner' && (
            <CashMovementForm
              key={id}
              storeId={access.storeId}
              shiftId={id}
              closed={shift.status === 'closed'}
              mutation={cash}
              locked={locked}
            />
          )}
          <h3 className="text-xl font-bold">Cash transaction ledger</h3>
          {movements.isFetching && <p role="status">Refreshing cash ledger…</p>}
          {movements.data?.rows.length === 0 && (
            <p>No cash movements yet. Opening cash is recorded separately.</p>
          )}
          {movements.data && movements.data.rows.length > 0 && (
            <CashLedger rows={movements.data.rows} />
          )}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={!movementPage || movements.isFetching}
              onClick={() => setMovementPage(movementPage - 1)}
            >
              Previous movements
            </Button>
            <span>Page {movementPage + 1}</span>
            <Button
              variant="outline"
              disabled={
                movements.isFetching ||
                !movements.data ||
                (movementPage + 1) * 20 >= movements.data.total
              }
              onClick={() => setMovementPage(movementPage + 1)}
            >
              Next movements
            </Button>
          </div>
        </section>
      )}
      <h2 className="text-xl font-bold">
        {access.role === 'owner' ? 'All shifts' : 'Your shifts'}
      </h2>
      {history.data?.rows.length === 0 && (
        <p>No shifts yet. Start by counting your drawer.</p>
      )}
      {history.data && history.data.rows.length > 0 && (
        <ShiftHistory
          rows={history.data.rows}
          locked={locked}
          onSelect={(newId) => {
            setSelectedId(newId);
            setMovementPage(0);
          }}
        />
      )}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          disabled={!page || history.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Previous shifts
        </Button>
        <span>Page {page + 1}</span>
        <Button
          variant="outline"
          disabled={
            history.isFetching ||
            !history.data ||
            (page + 1) * 20 >= history.data.total
          }
          onClick={() => setPage(page + 1)}
        >
          Next shifts
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        GCash is recorded separately and never changes physical drawer cash.
        Only the drawer's cashier can finalize its counted closing balance.
      </p>
    </main>
  );
}
