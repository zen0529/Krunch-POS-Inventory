import { z } from 'zod';

export function manilaDateRange(from: string, through: string) {
  if (from) z.iso.date().parse(from);
  if (through) z.iso.date().parse(through);
  if (from && through && through < from)
    throw new Error('End date must not precede start date.');
  return {
    from: from ? `${from}T00:00:00+08:00` : undefined,
    to: through
      ? new Date(
          Date.parse(`${through}T00:00:00+08:00`) + 86_400_000,
        ).toISOString()
      : undefined,
  };
}
