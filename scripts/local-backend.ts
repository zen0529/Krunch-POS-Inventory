import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

export const databaseContainer = 'supabase_db_Krunch-POS-Inventory';
export function localBackend() {
  let status: Record<string, string>;
  try {
    status = JSON.parse(
      execFileSync(
        process.platform === 'win32' ? 'supabase.exe' : 'supabase',
        ['status', '-o', 'json'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ),
    );
  } catch {
    throw new Error(
      'Start the Krunch local Supabase stack before local setup/tests.',
    );
  }
  assert.equal(
    status.API_URL,
    'http://127.0.0.1:55321',
    'Refusing a non-Krunch or remote target.',
  );
  assert.equal(
    new URL(status.DB_URL).port,
    '55322',
    'Refusing unexpected database port.',
  );
  assert.ok(
    status.SERVICE_ROLE_KEY && status.ANON_KEY,
    'Local API keys are unavailable.',
  );
  return status;
}
export function localSql(sql: string, args: string[] = []) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      databaseContainer,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      ...args,
    ],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  );
}
