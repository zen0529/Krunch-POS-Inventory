import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { localBackend } from './local-backend.ts';
localBackend();
const types = execFileSync(
  process.platform === 'win32' ? 'supabase.exe' : 'supabase',
  ['gen', 'types', '--local', '--lang', 'typescript', '--schema', 'public'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
);
if (!types.includes('export type Database'))
  throw new Error('Database type generation failed. Existing types retained.');
writeFileSync('src/types/database.ts', types);
