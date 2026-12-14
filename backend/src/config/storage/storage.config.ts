import { registerAs } from '@nestjs/config';

export const STORAGE_CONFIG = 'storage';

export interface StorageConfig {
  /** Project URL, e.g. https://xyz.supabase.co. Empty = storage not configured. */
  supabaseUrl: string;
  /**
   * Secret key (`sb_secret_...`) or legacy `service_role` JWT. It bypasses RLS,
   * so it stays server-side and never reaches the browser.
   */
  serviceRoleKey: string;
  bucket: string;
  /**
   * Base URL that image keys are appended to for public links. Defaults to the
   * bucket's public URL; set it to put a CDN in front of the bucket.
   */
  publicUrl: string;
}

const trimSlash = (value: string) => value.replace(/\/+$/, '');

export default registerAs(STORAGE_CONFIG, (): StorageConfig => {
  const supabaseUrl = trimSlash(process.env.SUPABASE_URL ?? '');
  const bucket = process.env.SUPABASE_BUCKET_NAME ?? '';
  const publicUrl = process.env.SUPABASE_STORAGE_PUBLIC_URL
    ? trimSlash(process.env.SUPABASE_STORAGE_PUBLIC_URL)
    : supabaseUrl && bucket
    ? `${supabaseUrl}/storage/v1/object/public/${bucket}`
    : '';

  return {
    supabaseUrl,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    bucket,
    publicUrl,
  };
});
