import { expect, it } from 'vitest';
import { csv } from './csv';

it('escapes delimiters, quotes, line breaks and spreadsheet formula inputs', () => {
  expect(
    csv([
      ['Name', 'Quantity'],
      ['=SUM(1,2)', 5],
      ['\t+CMD', 2],
      ['a"b\nc', -1],
    ]),
  ).toBe(
    '"Name","Quantity"\r\n"\'=SUM(1,2)","5"\r\n"\'\t+CMD","2"\r\n"a""b\nc","-1"',
  );
});
it('preserves exact signed decimal strings while escaping formula expressions', () => {
  expect(csv([['-0.00333333', '-1+CMD']])).toBe('"-0.00333333","\'-1+CMD"');
});
