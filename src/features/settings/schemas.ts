import { z } from 'zod';
export const cashierSchema = z.object({
  userId: z.uuid('Enter the existing Auth user UUID.'),
  displayName: z.string().trim().min(1).max(120),
  active: z.boolean(),
  reason: z.string().trim().min(1, 'A reason is required.').max(1000),
});
