import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { parseClientEnv } from './env';

const config = parseClientEnv(import.meta.env);
export const supabase = createClient<Database>(config.url, config.key);
