import { z } from 'zod';

export const emailSchema = z.object({
  email: z.email('Enter a valid email address.').max(254),
});
export const signInSchema = emailSchema.extend({
  password: z.string().min(1, 'Enter your password.').max(256),
});
export const passwordSchema = z.object({
  password: z.string().min(12, 'Use at least 12 characters.').max(256),
});
