import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVariantToProductImage1797239435204
  implements MigrationInterface
{
  name = 'AddVariantToProductImage1797239435204';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "product_image" ADD "variant_id" uuid`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_59a7d2355ee55c185cc88b8a26" ON "product_image"  ("variant_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "product_image" ADD CONSTRAINT "FK_59a7d2355ee55c185cc88b8a26d" FOREIGN KEY ("variant_id") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "product_image" DROP CONSTRAINT "FK_59a7d2355ee55c185cc88b8a26d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_59a7d2355ee55c185cc88b8a26"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_image" DROP COLUMN "variant_id"`,
    );
  }
}
