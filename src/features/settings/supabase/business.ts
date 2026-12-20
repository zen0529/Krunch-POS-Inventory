import type { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import { validateImageFile } from '@/lib/image';
import { businessSchema } from '../schemas';
export async function readBusiness(storeId: string, signal: AbortSignal) {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('id', storeId)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return { ...data, logoUrl: storeLogoUrl(data.logo_path) };
}
export function saveBusiness(request: {
  storeId: string;
  key: string;
  version: number;
  input: z.infer<typeof businessSchema>;
}) {
  return commandResult(
    supabase.rpc('save_business_settings', {
      p_store_id: request.storeId,
      p_key: request.key,
      p_version: request.version,
      p_input: businessSchema.parse(request.input),
    }),
  );
}
export function storeLogoUrl(path: string) {
  return path
    ? supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl
    : '';
}
export async function uploadStoreLogo({
  storeId,
  file,
}: {
  storeId: string;
  file: File;
}) {
  const extension = await validateImageFile(file);
  const path = `${storeId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from('store-assets')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
