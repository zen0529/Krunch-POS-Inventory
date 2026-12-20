import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { CategoryEditor } from './CategoryEditor';
import { ProductEditor } from './ProductEditor';

const mutate = vi.hoisted(() => vi.fn());
vi.mock('../hooks/use-catalog', () => ({
  useSaveCategory: () => ({ mutate, isPending: false, error: null }),
  useSaveProduct: () => ({ mutate, isPending: false, error: null }),
  useProductImageUpload: () => ({ isPending: false, error: null }),
}));
const access = {
  storeId: '52000000-0000-4000-8000-000000000001',
  userId: 'owner',
  role: 'owner' as const,
  storeName: 'Test',
};
const category = {
  id: '53000000-0000-4000-8000-000000000001',
  store_id: access.storeId,
  name: 'Meals',
  sort_order: 0,
  active: true,
  version: 1,
  updated_at: '',
};
beforeEach(() => mutate.mockClear());

it('keeps the category edit revision when a background refresh arrives', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <CategoryEditor access={access} initial={category} onSaved={() => {}} />,
  );
  await user.clear(screen.getByLabelText('Category name'));
  await user.type(screen.getByLabelText('Category name'), 'My edit');
  rerender(
    <CategoryEditor
      access={access}
      initial={{ ...category, version: 2, name: 'Other edit' }}
      onSaved={() => {}}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Save category' }));
  await waitFor(() =>
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 1,
        input: { name: 'My edit', active: true, sortOrder: 0 },
      }),
      expect.anything(),
    ),
  );
});
it('keeps the product edit revision when a background refresh arrives', async () => {
  const initial = {
    id: '54000000-0000-4000-8000-000000000001',
    store_id: access.storeId,
    category_id: category.id,
    name: 'Meal',
    description: '',
    image_path: '',
    imageUrl: '',
    active: true,
    version: 1,
    updated_at: '',
    product_variants: [],
  };
  const user = userEvent.setup();
  const { rerender } = render(
    <ProductEditor
      access={access}
      categories={[category]}
      initial={initial}
      onSaved={() => {}}
    />,
  );
  await user.clear(screen.getByLabelText('Product name'));
  await user.type(screen.getByLabelText('Product name'), 'My meal');
  rerender(
    <ProductEditor
      access={access}
      categories={[category]}
      initial={{ ...initial, version: 2, name: 'Other meal' }}
      onSaved={() => {}}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Save product' }));
  await waitFor(() =>
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 1,
        input: expect.objectContaining({ name: 'My meal' }),
      }),
      expect.anything(),
    ),
  );
});
