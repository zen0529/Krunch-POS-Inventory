import { z } from 'zod';

export function parseClientEnv(env: Record<string, unknown>) {
  const result = z
    .object({
      VITE_SUPABASE_URL: z.url(),
      VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    })
    .safeParse(env);
  const invalid = () =>
    new Error(
      'Configure a valid public Supabase URL and publishable key in .env.local. Never use a secret or service-role key.',
    );
  if (!result.success) throw invalid();
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
    result.data;
  const parsed = new URL(url);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (
    parsed.username ||
    parsed.password ||
    (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:'))
  )
    throw invalid();
  if (!key.startsWith('sb_publishable_')) {
    try {
      const claims = JSON.parse(
        atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
      ) as { role?: string };
      if (key.split('.').length !== 3 || claims.role !== 'anon')
        throw invalid();
    } catch {
      throw invalid();
    }
  }
  return { url, key };
}
