import { MigrationInterface, QueryRunner } from 'typeorm';
import { VN_PROVINCES, VN_WARDS } from '../app/location/data/vn-units-v5.2.0';

const BATCH_SIZE = 500;

/**
 * Seeds the 34 provinces and 3321 wards in force since 07/2025 (decree
 * 388/NQ-UBTVQH16). Rows are upserted, so rerunning it after a dataset fix
 * only updates names and postal codes.
 */
export class SeedVnLocations1797300384550 implements MigrationInterface {
  name = 'SeedVnLocations1797300384550';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.insertBatches(
      queryRunner,
      'INSERT INTO "province" ("code", "name") VALUES',
      'ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name"',
      VN_PROVINCES.map(([code, name]) => [code, name]),
    );
    await this.insertBatches(
      queryRunner,
      'INSERT INTO "ward" ("code", "name", "province_code", "postal_code") VALUES',
      'ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "province_code" = EXCLUDED."province_code", "postal_code" = EXCLUDED."postal_code"',
      VN_WARDS.map(([code, name, provinceCode, postalCode]) => [
        code,
        name,
        provinceCode,
        postalCode,
      ]),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Address FKs are ON DELETE SET NULL, so addresses keep their copied names.
    await queryRunner.query(`DELETE FROM "ward"`);
    await queryRunner.query(`DELETE FROM "province"`);
  }

  private async insertBatches(
    queryRunner: QueryRunner,
    head: string,
    tail: string,
    rows: (string | null)[][],
  ): Promise<void> {
    for (let start = 0; start < rows.length; start += BATCH_SIZE) {
      const batch = rows.slice(start, start + BATCH_SIZE);
      const params: (string | null)[] = [];
      const values = batch.map((row) => {
        const placeholders = row.map((value) => {
          params.push(value);
          return `$${params.length}`;
        });
        return `(${placeholders.join(', ')})`;
      });
      await queryRunner.query(`${head} ${values.join(', ')} ${tail}`, params);
    }
  }
}
