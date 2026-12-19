import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/query-client';
import { SessionContext } from '../hooks/session-context';
import { SignInPage } from './SignInPage';

vi.mock('../supabase/auth', () => ({
  signIn: vi
    .fn()
    .mockRejectedValue(
      new Error('Sign-in failed. Check your credentials and connection.'),
    ),
}));

it('validates credentials, toggles visibility and shows a failed sign-in without navigating', async () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionContext value={{ session: null, loading: false, error: null }}>
        <MemoryRouter>
          <SignInPage />
        </MemoryRouter>
      </SessionContext>
    </QueryClientProvider>,
  );
  await user.type(screen.getByLabelText('Email address'), 'user@example.com');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Enter your password.')).toBeVisible();
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'wrong-password',
  );
  await user.click(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute(
    'type',
    'text',
  );
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in failed.');
  expect(
    screen.getByRole('heading', { name: 'Sign in to Krunch' }),
  ).toBeVisible();
});
