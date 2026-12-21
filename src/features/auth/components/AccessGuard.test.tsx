import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({
  query: {
    isPending: false,
    isError: true,
    isFetching: false,
    data: {
      storeId: 'store',
      userId: 'user',
      role: 'kitchen',
      storeName: 'Krunch',
    } as object | null,
    error: new Error('Network unavailable'),
    refetch: vi.fn(),
  },
}));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useQuery: () => fake.query,
}));
vi.mock('../hooks/session-context', () => ({
  useSession: () => ({
    session: { user: { id: 'user' } },
    loading: false,
    error: null,
  }),
}));
vi.mock('../hooks/use-auth-actions', () => ({
  useSignOut: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));
vi.mock('../supabase/auth', () => ({ readAccess: vi.fn() }));
import { AccessGuard } from './AccessGuard';
function mount() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/kitchen']}>
        <Routes>
          <Route element={<AccessGuard />}>
            <Route path="/kitchen" element={<h1>Cached kitchen board</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it('preserves last verified kitchen access on transient refresh failure with a visible warning', () => {
  mount();
  expect(
    screen.getByRole('heading', { name: 'Cached kitchen board' }),
  ).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Could not refresh access',
  );
});
it('blocks a confirmed missing membership even with an existing session', () => {
  fake.query.data = null;
  fake.query.isError = false;
  mount();
  expect(
    screen.getByRole('heading', { name: 'Store access unavailable' }),
  ).toBeVisible();
  expect(screen.queryByText('Cached kitchen board')).toBeNull();
});
