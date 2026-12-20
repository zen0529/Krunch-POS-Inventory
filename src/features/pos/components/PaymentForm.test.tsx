import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { PaymentForm } from './PaymentForm';
it('does not change a payment already being entered when the store default refreshes', async () => {
  const user = userEvent.setup();
  const props = {
    owner: true,
    subtotal: 10000,
    disabled: false,
    onSubmit: vi.fn(),
  };
  const { rerender } = render(<PaymentForm {...props} defaultMethod="Cash" />);
  await user.clear(screen.getByLabelText('Cash tendered (PHP)'));
  await user.type(screen.getByLabelText('Cash tendered (PHP)'), '100');
  rerender(<PaymentForm {...props} defaultMethod="GCash" />);
  expect(screen.getByLabelText('Payment method')).toHaveValue('Cash');
  expect(screen.getByLabelText('Cash tendered (PHP)')).toHaveValue('100');
});
