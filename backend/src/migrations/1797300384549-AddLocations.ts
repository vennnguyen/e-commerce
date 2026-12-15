import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLocations1797300384549 implements MigrationInterface {
  name = 'AddLocations1797300384549';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ward" ("code" character varying(5) NOT NULL, "name" character varying(100) NOT NULL, "province_code" character varying(2) NOT NULL, "postal_code" character varying(10), CONSTRAINT "PK_14bd787455693efede59d248a7d" PRIMARY KEY ("code"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0e0364da0254f18f94b027751d" ON "ward"  ("province_code") `,
    );
    await queryRunner.query(
      `CREATE TABLE "province" ("code" character varying(2) NOT NULL, "name" character varying(100) NOT NULL, CONSTRAINT "PK_3288dfa18d390ed33b359fc0418" PRIMARY KEY ("code"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ADD "province_code" character varying(2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ADD "ward_code" character varying(5)`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ALTER COLUMN "district" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_858a97d2423118631af080793f" ON "address"  ("province_code") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3b11e3dd0964b66967ce5acdfd" ON "address"  ("ward_code") `,
    );
    await queryRunner.query(
      `ALTER TABLE "ward" ADD CONSTRAINT "FK_0e0364da0254f18f94b027751d5" FOREIGN KEY ("province_code") REFERENCES "province"("code") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ADD CONSTRAINT "FK_858a97d2423118631af080793f1" FOREIGN KEY ("province_code") REFERENCES "province"("code") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ADD CONSTRAINT "FK_3b11e3dd0964b66967ce5acdfd8" FOREIGN KEY ("ward_code") REFERENCES "ward"("code") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "address" DROP CONSTRAINT "FK_3b11e3dd0964b66967ce5acdfd8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" DROP CONSTRAINT "FK_858a97d2423118631af080793f1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ward" DROP CONSTRAINT "FK_0e0364da0254f18f94b027751d5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3b11e3dd0964b66967ce5acdfd"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_858a97d2423118631af080793f"`,
    );
    await queryRunner.query(
      `UPDATE "address" SET "district" = '' WHERE "district" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "address" ALTER COLUMN "district" SET NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "address" DROP COLUMN "ward_code"`);
    await queryRunner.query(
      `ALTER TABLE "address" DROP COLUMN "province_code"`,
    );
    await queryRunner.query(`DROP TABLE "province"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0e0364da0254f18f94b027751d"`,
    );
    await queryRunner.query(`DROP TABLE "ward"`);
  }
}
