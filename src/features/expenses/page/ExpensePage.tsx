import { Link, useOutletContext, useParams } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useExpense, useReceiptDownload } from '../hooks/use-expenses';
import { ExpenseReversalForm } from '../components/ExpenseReversalForm';
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const date = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
export function ExpensePage() {
  const access = useOutletContext<StoreAccess>();
  const { expenseId = '' } = useParams();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  return (
    <OwnerExpense
      key={`${access.storeId}:${access.userId}:${expenseId}`}
      access={access}
      id={expenseId}
    />
  );
}
function OwnerExpense({ access, id }: { access: StoreAccess; id: string }) {
  const query = useExpense(access, id);
  const receipt = useReceiptDownload(access, query.data?.receipt_path ?? '');
  const expense = query.data;
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <Button variant="outline" asChild>
        <Link to="/expenses">Expense history</Link>
      </Button>
      {query.isPending && <p role="status">Loading expense…</p>}
      {query.error && (
        <p role="alert" className="text-danger">
          {query.error.message}
        </p>
      )}
      {expense && (
        <>
          <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
            <h1 className="text-3xl font-bold">Expense {expense.expense_no}</h1>
            <p className="text-lg font-semibold">{expense.description}</p>
            <p>
              Classification: {expense.classification} ·{' '}
              {expense.category_name_snapshot}
            </p>
            <p>
              Paid: {peso.format((expense.amount_minor ?? 0) / 100)} ·{' '}
              {expense.payment_method}
            </p>
            <p>
              Paid at: {date.format(new Date(expense.paid_at ?? ''))} (Manila)
            </p>
            <p>
              Posted: {date.format(new Date(expense.posted_at ?? ''))} (Manila)
            </p>
            <p>Status: {expense.status}</p>
            <p>
              {expense.register_shift_id
                ? 'Linked actual drawer payout'
                : 'Paid outside the drawer'}
            </p>
            {expense.notes && <p>Notes: {expense.notes}</p>}
            {expense.status === 'reversed' && (
              <>
                <p>
                  Reversed: {date.format(new Date(expense.reversed_at ?? ''))}{' '}
                  (Manila)
                </p>
                <p>{expense.reversal_reason}</p>
              </>
            )}
            {expense.receipt_path && (
              <div className="space-y-2">
                <Button
                  variant="outline"
                  disabled={receipt.isFetching}
                  onClick={() => void receipt.refetch()}
                >
                  Prepare private receipt download
                </Button>
                {receipt.error && (
                  <p role="alert" className="text-danger">
                    {receipt.error.message}
                  </p>
                )}
                {receipt.data && (
                  <a
                    className="block underline"
                    href={receipt.data}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download private receipt (link expires after one minute)
                  </a>
                )}
              </div>
            )}
          </section>
          <ExpenseReversalForm
            access={access}
            id={id}
            method={expense.payment_method ?? ''}
            linked={!!expense.register_shift_id}
            reversed={expense.status === 'reversed'}
          />
        </>
      )}
    </main>
  );
}
