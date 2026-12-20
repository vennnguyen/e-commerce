import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Supabase serves every table of the `public` schema over its Data API to the
 * roles `anon` and `authenticated`, whose key is meant to be public. This app
 * never uses that API, and the tables hold sessions and password hashes: take
 * the rights away, for the present tables and for those of later migrations.
 *
 * Other servers do not have these roles; nothing happens there.
 */
export class CloseSupabaseDataApi1797800000000 implements MigrationInterface {
  name = 'CloseSupabaseDataApi1797800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const roles = (await queryRunner.query(
      `SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`,
    )) as { rolname: string }[];

    for (const { rolname } of roles) {
      for (const kind of ['TABLES', 'SEQUENCES']) {
        await queryRunner.query(
          `REVOKE ALL ON ALL ${kind} IN SCHEMA public FROM ${rolname}`,
        );
        await queryRunner.query(
          `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ${kind} FROM ${rolname}`,
        );
      }
    }
  }

  public async down(): Promise<void> {
    // Nothing to undo: opening the tables again is never wanted.
  }
}
