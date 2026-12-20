import { z } from 'zod';

export const quantityText = z
  .string()
  .regex(
    /^\d{1,12}(\.\d{1,6})?$/,
    'Enter a quantity with at most 6 decimal places.',
  );
export const moneyText = z
  .string()
  .regex(
    /^\d{1,12}(\.\d{1,2})?$/,
    'Enter a PHP amount with at most 2 decimal places.',
  );
