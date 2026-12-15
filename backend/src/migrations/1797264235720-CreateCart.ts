import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCart1797264235720 implements MigrationInterface {
  name = 'CreateCart1797264235720';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cart" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "PK_c524ec48751b9b5bcfbf6e59be7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_f091e86a234693a49084b4c2c8" ON "cart"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cart_item" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "cart_id" uuid NOT NULL, "product_id" uuid NOT NULL, "variant_id" uuid, "quantity" integer NOT NULL, CONSTRAINT "PK_bd94725aa84f8cf37632bcde997" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b6b2a4f1f533d89d218e70db94" ON "cart_item"  ("cart_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_67a2e8406e01ffa24ff9026944" ON "cart_item"  ("product_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b616e11e081d5f550839882548" ON "cart_item"  ("variant_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_cart_item_variant" ON "cart_item"  ("cart_id", "variant_id") WHERE "variant_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_cart_item_product" ON "cart_item"  ("cart_id", "product_id") WHERE "variant_id" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart" ADD CONSTRAINT "FK_f091e86a234693a49084b4c2c86" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_item" ADD CONSTRAINT "FK_b6b2a4f1f533d89d218e70db941" FOREIGN KEY ("cart_id") REFERENCES "cart"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_item" ADD CONSTRAINT "FK_67a2e8406e01ffa24ff9026944e" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_item" ADD CONSTRAINT "FK_b616e11e081d5f5508398825485" FOREIGN KEY ("variant_id") REFERENCES "product_variant"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cart_item" DROP CONSTRAINT "FK_b616e11e081d5f5508398825485"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_item" DROP CONSTRAINT "FK_67a2e8406e01ffa24ff9026944e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart_item" DROP CONSTRAINT "FK_b6b2a4f1f533d89d218e70db941"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart" DROP CONSTRAINT "FK_f091e86a234693a49084b4c2c86"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_cart_item_product"`);
    await queryRunner.query(`DROP INDEX "public"."uq_cart_item_variant"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b616e11e081d5f550839882548"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_67a2e8406e01ffa24ff9026944"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b6b2a4f1f533d89d218e70db94"`,
    );
    await queryRunner.query(`DROP TABLE "cart_item"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f091e86a234693a49084b4c2c8"`,
    );
    await queryRunner.query(`DROP TABLE "cart"`);
  }
}
