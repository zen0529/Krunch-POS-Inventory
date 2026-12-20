import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { ProductionPage } from './ProductionPage';
import { CommandError } from '@/lib/command';

const state = vi.hoisted(() => ({ status: 'active', mutate: vi.fn() }));
vi.mock('react-router', async (original) => ({
  ...(await original<typeof import('react-router')>()),
  useOutletContext: () => ({
    storeId: 'store',
    userId: 'owner',
    role: 'owner',
    storeName: 'Test',
  }),
}));
vi.mock('@/features/recipes', () => ({
  useRecipe: () => ({
    data: {
      id: 'recipe',
      name: 'Sauce',
      status: state.status,
      version: 1,
      yield_base_qty: 600,
      output_unit_snapshot: 'g',
      lines: [],
    },
    isFetching: false,
    error: null,
  }),
}));
vi.mock('../hooks/use-production', () => ({
  useBatches: () => ({
    data: { rows: [], total: 0 },
    isFetching: false,
    error: null,
  }),
  useProductionRecipes: () => ({
    data: [{ id: 'recipe', name: 'Sauce', version: 1 }],
    isFetching: false,
    error: null,
  }),
  usePostBatch: () => ({
    isPending: false,
    error: new CommandError('Lost response', true),
    mutate: state.mutate,
    locked: true,
    pending: { key: 'original-key' },
    retry: state.mutate,
  }),
}));
it('retains same-request reconciliation after another session retires the recipe', () => {
  state.status = 'active';
  const { rerender } = render(
    <MemoryRouter>
      <ProductionPage />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole('button', { name: 'Retry same request' }),
  ).toBeVisible();
  state.status = 'retired';
  rerender(
    <MemoryRouter>
      <ProductionPage />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole('button', { name: 'Retry same request' }),
  ).toBeVisible();
  expect(screen.getByLabelText('Active production recipe')).toBeDisabled();
});
