import { expect, it } from 'vitest';
import { reportRange, reportCsv, formatReportValue } from './reports';
it('uses Manila dates for presets across UTC midnight and month boundaries', () => {
  const now = new Date('2026-01-31T16:30:00Z');
  expect(reportRange('today', now)).toEqual({
    from: '2026-02-01',
    through: '2026-02-01',
  });
  expect(reportRange('yesterday', now)).toEqual({
    from: '2026-01-31',
    through: '2026-01-31',
  });
  expect(reportRange('7days', now)).toEqual({
    from: '2026-01-26',
    through: '2026-02-01',
  });
  expect(reportRange('month', now)).toEqual({
    from: '2026-02-01',
    through: '2026-02-01',
  });
});
it('exports exact decimal text with units, selected dates, timezone and escaped formulas', () => {
  const output = reportCsv(
    'products',
    [
      {
        product: '=HYPERLINK("bad")',
        variant: 'Two, pieces',
        flavor: 'Soy\nGarlic',
        category: 'Meals',
        units: '2',
        gross_sales: '200',
        discounts: '0',
        refunds: '0',
        net_sales: '200',
        cogs: '68.00000001',
        gross_profit: '131.99999999',
      },
    ],
    { from: '2026-01-01', through: '2026-01-02' },
  );
  expect(output).toContain('COGS (PHP)');
  expect(output).toContain('68.00000001');
  expect(output).toContain('Asia/Manila');
  expect(output).toContain('2026-01-02');
  expect(output).toContain("'=HYPERLINK");
  expect(output).toContain('"Two, pieces"');
});
it('exports the sales payment breakdown without converting decimal text', () => {
  const output = reportCsv(
    'sales',
    [],
    { from: '2026-01-01', through: '2026-01-01' },
    [{ method: 'GCash', received: '100.00', refunded: '0.01' }],
  );
  expect(output).toContain('Customer payment method');
  expect(output).toContain('"GCash","100.00","0.01"');
});
it('formats financial display without changing numeric-looking names or SKUs', () => {
  expect(
    formatReportValue({ key: 'product', label: 'Product' }, '12345.678901234'),
  ).toBe('12345.678901234');
  expect(formatReportValue({ key: 'sku', label: 'Sku' }, '00001.00')).toBe(
    '00001.00',
  );
  expect(
    formatReportValue(
      { key: 'cogs', label: 'COGS (PHP)' },
      '40.0000000000000000',
    ),
  ).toBe('₱40.00');
  expect(
    formatReportValue({ key: 'cogs', label: 'COGS (PHP)' }, '0.00000001'),
  ).toBe('₱0.00000001');
});
