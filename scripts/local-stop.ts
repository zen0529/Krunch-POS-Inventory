import { execFileSync } from 'node:child_process';
import { localBackend } from './local-backend.ts';
localBackend();
execFileSync(
  process.platform === 'win32' ? 'supabase.exe' : 'supabase',
  ['stop', '--project-id', 'Krunch-POS-Inventory'],
  { stdio: 'inherit' },
);
