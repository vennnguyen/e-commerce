import { MigrationInterface, QueryRunner } from 'typeorm';

/** The store is in Vietnamese only: drops English and every text in it. */
export class RemoveEnglish1797747000000 implements MigrationInterface {
  name = 'RemoveEnglish1797747000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'category_translation',
      'product_translation',
      'product_option_translation',
      'product_option_value_translation',
      'product_attribute_translation',
      'locale_config',
    ]) {
      await queryRunner.query(
        `DELETE FROM "${table}" WHERE "locale_id" IN (SELECT "id" FROM "locale" WHERE "code" = 'en')`,
      );
    }
    await queryRunner.query(`DELETE FROM "locale" WHERE "code" = 'en'`);
  }

  /** Brings back the language, not its texts. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "locale" ("id", "code", "name", "native_name", "is_default", "is_active", "display_order")
       VALUES ('0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f5002', 'en', 'English', 'English', false, true, 1)`,
    );
  }
}
