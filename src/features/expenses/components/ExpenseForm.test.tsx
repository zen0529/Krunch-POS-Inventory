import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { ExpenseForm } from './ExpenseForm';
vi.mock('@/features/register', () => ({
  useOpenDrawers: () => ({ data: [] }),
}));
vi.mock('@/features/settings', () => ({
  useBusiness: () => ({ data: { default_payment_method: 'Cash' } }),
}));
vi.mock('../hooks/use-expenses', () => ({
  usePostExpense: () => ({ locked: false, pending: null, mutate: vi.fn() }),
  useUploadReceipt: () => ({ isPending: false }),
  useExpenseCategories: () => ({
    data: [
      {
        id: 'equipment',
        name: 'Equipment',
        active: true,
        default_classification: 'capital',
      },
      {
        id: 'rent',
        name: 'Rent',
        active: true,
        default_classification: 'operating',
      },
    ],
  }),
}));
it('uses category defaults until the owner deliberately overrides classification', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ExpenseForm
        access={{
          storeId: 'store',
          userId: 'owner',
          role: 'owner',
          storeName: 'Test',
        }}
      />
    </MemoryRouter>,
  );
  const category = screen.getByLabelText('Expense category');
  const classification = screen.getByLabelText('Classification');
  await user.selectOptions(category, 'equipment');
  expect(classification).toHaveValue('capital');
  await user.selectOptions(category, 'rent');
  expect(classification).toHaveValue('operating');
  await user.selectOptions(classification, 'capital');
  await user.selectOptions(category, 'equipment');
  await user.selectOptions(category, 'rent');
  expect(classification).toHaveValue('capital');
});
