import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Widens address columns that were too short for real Vietnamese addresses
 * ("Thành phố Hồ Chí Minh" is 21 characters). Hand-written: the generated
 * version dropped and re-added each column, which would delete every address.
 */
const WIDENED: Array<[column: string, from: number, to: number]> = [
  ['full_name', 20, 100],
  ['address_line1', 225, 255],
  ['address_line2', 225, 255],
  ['ward', 20, 100],
  ['district', 20, 100],
  ['city', 20, 100],
];

export class WidenAddressColumns1797264991438 implements MigrationInterface {
  name = 'WidenAddressColumns1797264991438';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [column, , to] of WIDENED) {
      await queryRunner.query(
        `ALTER TABLE "address" ALTER COLUMN "${column}" TYPE character varying(${to})`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Values longer than the old limit are cut so the revert cannot fail.
    for (const [column, from] of WIDENED) {
      await queryRunner.query(
        `ALTER TABLE "address" ALTER COLUMN "${column}" TYPE character varying(${from}) USING left("${column}", ${from})`,
      );
    }
  }
}
