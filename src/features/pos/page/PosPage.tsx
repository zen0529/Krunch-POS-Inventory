import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import { Minus, Plus, ImageIcon, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import type { StoreAccess } from '@/features/auth';
import { useOwnShift } from '@/features/register';
import { useCategories } from '@/features/catalog';
import { useBusiness } from '@/features/settings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCheckout, usePosCatalog } from '../hooks/use-pos';
import { PaymentForm } from '../components/PaymentForm';
import {
  pendingCheckoutSchema,
  pendingKey,
  savePending,
  canReleasePending,
  type PendingCheckout,
  type CartLine,
  type paymentSchema,
} from '../utils/checkout';
const currency = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});

export function PosPage() {
  const access = useOutletContext<StoreAccess>();
  return (
    <PosWorkspace key={`${access.storeId}:${access.userId}`} access={access} />
  );
}
function PosWorkspace({ access }: { access: StoreAccess }) {
  const navigate = useNavigate();
  const storageKey = pendingKey(access.storeId, access.userId);
  const [recovery] = useState(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return { pending: null, error: '' };
      const pending = pendingCheckoutSchema.parse(JSON.parse(raw));
      if (
        pending.storeId !== access.storeId ||
        pending.userId !== access.userId
      )
        throw new Error('Saved checkout belongs to a different operator.');
      return { pending, error: '' };
    } catch {
      return {
        pending: null,
        error:
          'Saved checkout could not be read. Do not submit another sale until the owner reconciles this browser’s saved request and order history.',
      };
    }
  });
  const [pending, setPending] = useState<PendingCheckout | null>(
    recovery.pending,
  );
  const [cart, setCart] = useState<CartLine[]>(recovery.pending?.cart ?? []);
  const [error, setError] = useState(recovery.error);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [categoryId, setCategoryId] = useState('');
  const categories = useCategories(access);
  const catalog = usePosCatalog(access, search, categoryId, page);
  const shift = useOwnShift(access);
  const checkout = useCheckout(access);
  const business = useBusiness(access);
  const locked = !!pending || checkout.isPending || !!recovery.error;
  const subtotal = cart.reduce(
    (sum, line) => sum + line.quantity * line.priceMinor,
    0,
  );
  function submitSaved(request: PendingCheckout) {
    checkout.mutate(request, {
      onSuccess: (result) => {
        // Keep the recovery key if cleanup fails; replay returns this same committed order.
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          setError(
            `Order ${result.orderNo} was posted. Saved recovery remains; retry to reopen this same receipt.`,
          );
          return;
        }
        setPending(null);
        setCart([]);
        navigate(`/orders/${result.id}`);
      },
      onError: (cause) => {
        if (canReleasePending(cause)) {
          try {
            sessionStorage.removeItem(storageKey);
            setPending(null);
          } catch {
            setError(
              'The rejected request could not be cleared. Retry it before creating another sale.',
            );
          }
        }
      },
    });
  }
  function pay(values: z.infer<typeof paymentSchema>) {
    if (!shift.data?.id || locked || !cart.length) return;
    const request = pendingCheckoutSchema.safeParse({
      key: crypto.randomUUID(),
      storeId: access.storeId,
      userId: access.userId,
      cart,
      input: {
        shiftId: shift.data.id,
        orderType: values.orderType,
        notes: values.notes,
        discount: values.discount,
        payment: {
          method: values.method,
          tendered: values.tendered,
          reference: values.reference,
          received: values.received,
        },
        lines: cart.map((line) => ({
          variantId: line.variantId,
          recipeId: line.recipeId,
          quantity: line.quantity,
          priceMinor: line.priceMinor,
        })),
      },
    });
    if (
      !request.success ||
      !Number.isSafeInteger(subtotal) ||
      subtotal > 99999999999999
    ) {
      setError('Review the cart quantities and total before checkout.');
      return;
    }
    if (!window.confirm('Record this paid order and consume its stock?'))
      return;
    try {
      savePending(sessionStorage, storageKey, request.data);
    } catch {
      setError(
        'The browser could not save the recovery key. No sale was submitted. Enable session storage and retry.',
      );
      return;
    }
    setError('');
    setPending(request.data);
    submitSaved(request.data);
  }
  function quantity(id: string, delta: number) {
    setCart((current) =>
      current
        .map((line) =>
          line.variantId === id
            ? { ...line, quantity: Math.min(9999, line.quantity + delta) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Point of sale</h1>
        <p className="text-muted-foreground">
          Drafts do not reserve stock. Availability is checked again when
          posting.
        </p>
      </header>
      {shift.isPending ? (
        <p role="status">Checking your register…</p>
      ) : shift.error ? (
        <p role="alert">{shift.error.message}</p>
      ) : (
        !shift.data && (
          <p role="alert">
            Open your drawer before checkout.{' '}
            <Link className="underline" to="/register">
              Go to register
            </Link>
          </p>
        )
      )}
      {(error || checkout.error) && (
        <p role="alert" className="text-danger">
          {error || checkout.error?.message}
        </p>
      )}
      {pending && (
        <section
          role="status"
          className="space-y-2 rounded-lg border border-warning bg-surface p-4"
        >
          <p>
            A saved checkout is awaiting confirmation. Retry its original
            details before creating another order.
          </p>
          <p className="break-all text-sm">
            Request {pending.key} · {pending.input.payment.method}
          </p>
          <Button
            disabled={checkout.isPending}
            onClick={() => submitSaved(pending)}
          >
            Retry saved checkout
          </Button>
        </section>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0 space-y-4">
          <div
            aria-label="Menu categories"
            className="flex gap-2 overflow-x-auto pb-2"
          >
            <Button
              variant={categoryId ? 'outline' : 'default'}
              className="shrink-0"
              aria-pressed={!categoryId}
              onClick={() => {
                setCategoryId('');
                setPage(0);
              }}
            >
              All categories
            </Button>
            {categories.data
              ?.filter((category) => category.active)
              .map((category) => (
                <Button
                  key={category.id}
                  className="shrink-0"
                  variant={categoryId === category.id ? 'default' : 'outline'}
                  aria-pressed={categoryId === category.id}
                  onClick={() => {
                    setCategoryId(category.id);
                    setPage(0);
                  }}
                >
                  {category.name}
                </Button>
              ))}
          </div>
          {categories.error && <p role="alert">{categories.error.message}</p>}
          <label className="block">
            Search menu
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
            />
          </label>
          <Button
            variant="outline"
            disabled={catalog.isFetching}
            onClick={() => void catalog.refetch()}
          >
            Refresh availability
          </Button>
          {catalog.isPending && <p role="status">Loading menu…</p>}
          {catalog.error && <p role="alert">{catalog.error.message}</p>}
          {catalog.isRefetching && <p role="status">Updating availability…</p>}
          {!catalog.isPending &&
            !catalog.error &&
            !catalog.data?.rows.length && <p>No matching menu variants.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.data?.rows.map((item) => (
              <article
                key={item.variant_id}
                className="overflow-hidden rounded-lg border border-border bg-surface"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-surface-muted">
                    <ImageIcon
                      aria-hidden="true"
                      className="text-muted-foreground"
                    />
                  </div>
                )}
                <div className="space-y-2 p-4">
                  <h2 className="font-bold">
                    {item.product_name} · {item.variant_name}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {[item.flavor, item.portion_size]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p>{currency.format(item.price_minor / 100)}</p>
                  <p className="text-sm">
                    Estimated servings: {item.availability}
                  </p>
                  <Button
                    className="min-h-11 w-full"
                    disabled={
                      locked || !item.recipe_id || item.availability < 1
                    }
                    aria-label={`Add ${item.product_name} ${item.variant_name}`}
                    onClick={() => {
                      if (!item.recipe_id) return;
                      const existing = cart.find(
                        (line) => line.variantId === item.variant_id,
                      );
                      if (
                        existing &&
                        (existing.priceMinor !== item.price_minor ||
                          existing.recipeId !== item.recipe_id)
                      ) {
                        setError(
                          'This variant changed. Remove its draft line, review current details and add it again.',
                        );
                        return;
                      }
                      if (existing) quantity(item.variant_id, 1);
                      else if (cart.length < 100)
                        setCart([
                          ...cart,
                          {
                            variantId: item.variant_id,
                            recipeId: item.recipe_id,
                            quantity: 1,
                            priceMinor: item.price_minor,
                            name: `${item.product_name} · ${item.variant_name}`,
                          },
                        ]);
                    }}
                  >
                    <Plus size={18} />
                    Add to order
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              Previous menu page
            </Button>
            <span>Page {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 24 >= (catalog.data?.total ?? 0)}
              onClick={() => setPage(page + 1)}
            >
              Next menu page
            </Button>
          </div>
        </section>
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-xl font-bold">Current order</h2>
          {!cart.length && (
            <p className="text-muted-foreground">
              Add a menu variant to begin.
            </p>
          )}
          {cart.map((line) => (
            <div
              key={line.variantId}
              className="space-y-2 border-b border-border pb-3"
            >
              <p className="font-semibold">{line.name}</p>
              <p>{currency.format(line.priceMinor / 100)} each</p>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={locked}
                  aria-label={`Decrease ${line.name}`}
                  onClick={() => quantity(line.variantId, -1)}
                >
                  <Minus size={18} />
                </Button>
                <span aria-label={`Quantity ${line.name}`}>
                  {line.quantity}
                </span>
                <Button
                  variant="outline"
                  disabled={locked || line.quantity === 9999}
                  aria-label={`Increase ${line.name}`}
                  onClick={() => quantity(line.variantId, 1)}
                >
                  <Plus size={18} />
                </Button>
                <span>
                  {currency.format((line.quantity * line.priceMinor) / 100)}
                </span>
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            disabled={locked || !cart.length}
            onClick={() => {
              if (window.confirm('Clear this unpaid draft?')) setCart([]);
            }}
          >
            <Trash2 size={18} />
            Clear draft
          </Button>
          {pending ? (
            <div className="space-y-2">
              <p>Saved payment: {pending.input.payment.method}</p>
              <p>Saved subtotal: {currency.format(subtotal / 100)}</p>
              <p>Saved discount: ₱{pending.input.discount}</p>
              <p>
                Saved tender:{' '}
                {pending.input.payment.method === 'Cash'
                  ? `₱${pending.input.payment.tendered}`
                  : 'GCash receipt confirmed'}
              </p>
            </div>
          ) : (
            <PaymentForm
              defaultMethod={
                business.data?.default_payment_method === 'GCash'
                  ? 'GCash'
                  : 'Cash'
              }
              owner={access.role === 'owner'}
              subtotal={subtotal}
              disabled={locked || !shift.data || !cart.length}
              onSubmit={pay}
            />
          )}
        </section>
      </div>
    </main>
  );
}
