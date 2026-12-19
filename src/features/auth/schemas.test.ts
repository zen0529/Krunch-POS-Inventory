import { expect, it } from 'vitest';
import { passwordSchema, signInSchema } from './schemas';

it('requires valid email and a password without rejecting an existing short password at sign-in', () => {
  expect(signInSchema.safeParse({ email: 'bad', password: '' }).success).toBe(
    false,
  );
  expect(
    signInSchema.safeParse({ email: 'user@example.com', password: 'existing' })
      .success,
  ).toBe(true);
  expect(passwordSchema.safeParse({ password: 'short' }).success).toBe(false);
  expect(
    passwordSchema.safeParse({ password: 'long-enough-password' }).success,
  ).toBe(true);
});
