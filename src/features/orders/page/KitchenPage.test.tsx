import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({
  query: vi.fn(),
  realtime: { status: 'live', arrival: 0 },
  refetch: vi.fn(),
  AccessError: class extends Error {},
}));
vi.mock('../hooks/use-kitchen-orders', () => ({
  useKitchenOrders: fake.query,
}));
vi.mock('../hooks/use-kitchen-realtime', () => ({
  useKitchenRealtime: () => fake.realtime,
}));
vi.mock('../supabase/kitchen', () => ({
  KitchenAccessError: fake.AccessError,
}));
import { KitchenPage } from './KitchenPage';
const order = {
  id: 'order',
  order_no: 42,
  paid_at: '2026-12-21T02:00:00Z',
  order_type: 'pickup',
  notes: 'No sauce\nKeep separate',
  financial_status: 'partially_refunded',
  items: [
    {
      id: 'item',
      product_name: 'Chicken meal',
      variant_name: 'Serving',
      quantity: 2,
      flavor: 'Original',
      portion_size: '150g',
    },
  ],
};
const result = () => ({
  data: { rows: [order], total: 41 },
  isPending: false,
  isFetching: false,
  error: null,
  refetch: fake.refetch,
});
function mount(role = 'kitchen') {
  return render(
    <MemoryRouter>
      <Routes>
        <Route
          element={
            <Outlet
              context={{
                storeId: 'store',
                userId: 'user',
                role,
                storeName: 'Krunch',
              }}
            />
          }
        >
          <Route index element={<KitchenPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}
afterEach(() => {
  vi.useRealTimers();
  fake.realtime.arrival = 0;
});
it('shows only preparation details and keeps the selected date/page until explicitly changed', () => {
  fake.query.mockReturnValue(result());
  mount();
  expect(screen.getByRole('article', { name: 'Order 42' })).toHaveTextContent(
    'Chicken meal',
  );
  expect(screen.getByText(/Partially refunded/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('Page 2')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Business date'), {
    target: { value: '2026-12-19' },
  });
  expect(screen.getByText('Page 1')).toBeVisible();
  expect(screen.getByLabelText('Business date')).toHaveValue('2026-12-19');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh orders' }));
  expect(fake.refetch).toHaveBeenCalled();
});
it('retains the previous selected date across Manila midnight and offers today explicitly', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-21T15:59:55Z'));
  fake.query.mockReturnValue(result());
  mount();
  expect(screen.getByLabelText('Business date')).toHaveValue('2026-12-21');
  act(() => vi.advanceTimersByTime(30_000));
  expect(screen.getByLabelText('Business date')).toHaveValue('2026-12-21');
  fireEvent.click(screen.getByRole('button', { name: 'View today' }));
  expect(screen.getByLabelText('Business date')).toHaveValue('2026-12-22');
});
it('hides cached records on denied access, and denies the cashier route', () => {
  fake.query.mockReturnValue({
    ...result(),
    error: new fake.AccessError('Access revoked'),
  });
  const view = mount();
  expect(screen.queryByRole('article')).toBeNull();
  expect(screen.getByRole('alert')).toHaveTextContent('Access revoked');
  view.unmount();
  mount('cashier');
  expect(
    screen.getByRole('heading', { name: 'Kitchen access required' }),
  ).toBeVisible();
});
it('renders empty and failed-refresh states without pretending data is fresh', () => {
  fake.query.mockReturnValue({
    ...result(),
    data: { rows: [], total: 0 },
    error: new Error('Could not refresh'),
  });
  mount();
  expect(
    screen.getByText('No orders on this page for the selected date.'),
  ).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Could not refresh');
});
