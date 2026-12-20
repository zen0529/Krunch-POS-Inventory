import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { BusinessForm } from './BusinessForm';
const mutate = vi.hoisted(() => vi.fn());
vi.mock('../hooks/use-business', () => ({
  useSaveBusiness: () => ({ mutate, isPending: false, error: null }),
  useUploadStoreLogo: () => ({
    isPending: false,
    isSuccess: false,
    error: null,
  }),
}));
const access = {
  storeId: 'b2000000-0000-4000-8000-000000000001',
  userId: 'owner',
  role: 'owner' as const,
  storeName: 'Actual store',
};
const initial = {
  id: access.storeId,
  name: 'Actual store',
  currency: 'PHP',
  timezone: 'Asia/Manila',
  contact_email: '',
  contact_phone: '',
  address: '',
  receipt_header: '',
  receipt_footer: '',
  settings_version: 1,
  logo_path: '',
  logoUrl: '',
  default_payment_method: 'Cash',
  created_at: '',
  updated_at: '',
};
it('keeps the profile edit revision and unsaved values when a background refresh arrives', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <BusinessForm access={access} initial={initial} />,
  );
  await user.clear(screen.getByLabelText('Business name'));
  await user.type(screen.getByLabelText('Business name'), 'My edit');
  rerender(
    <BusinessForm
      access={access}
      initial={{ ...initial, name: 'Other owner edit', settings_version: 2 }}
    />,
  );
  await user.click(
    screen.getByRole('button', { name: 'Save business settings' }),
  );
  await waitFor(() =>
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 1,
        input: expect.objectContaining({ name: 'My edit' }),
      }),
      expect.anything(),
    ),
  );
});
