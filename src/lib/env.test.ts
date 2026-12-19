import { describe, expect, it } from 'vitest';
import { parseClientEnv } from './env';

describe('public client configuration', () => {
  const valid = {
    VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_localtest',
  };
  it('accepts publishable configuration', () => {
    expect(parseClientEnv(valid)).toEqual({
      url: valid.VITE_SUPABASE_URL,
      key: valid.VITE_SUPABASE_PUBLISHABLE_KEY,
    });
  });
  it.each([
    'sb_secret_never-public',
    'not-a-key',
    '',
    'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature',
  ])('rejects invalid or privileged key %s', (key) => {
    expect(() =>
      parseClientEnv({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: key }),
    ).toThrow();
  });
  it('permits the legacy local anon key only with anon role', () => {
    const key = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature';
    expect(
      parseClientEnv({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: key }).key,
    ).toBe(key);
  });
  it.each([
    'https://user:password@example.com',
    'http://example.com',
    'file:///tmp/db',
    '',
  ])('rejects unsafe URL %s', (url) => {
    expect(() =>
      parseClientEnv({ ...valid, VITE_SUPABASE_URL: url }),
    ).toThrow();
  });
});
