/**
 * `DB_SSL=true` encrypts the connection, for a hosted Postgres such as Supabase.
 * Like libpq's `sslmode=require`, it does not check the certificate: Supabase
 * signs with its own authority.
 */
export function databaseSsl(): { rejectUnauthorized: boolean } | false {
  return process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false;
}
