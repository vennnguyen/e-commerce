import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCoupons1797304266645 implements MigrationInterface {
  name = 'CreateCoupons1797304266645';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."coupon_discount_type_enum" AS ENUM('percentage', 'fixed_amount')`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(50) NOT NULL, "description" text, "discount_type" "public"."coupon_discount_type_enum" NOT NULL, "discount_value" numeric(18,2) NOT NULL, "min_order_amount" numeric(18,2) NOT NULL DEFAULT '0', "max_discount_amount" numeric(18,2), "usage_limit" integer, "usage_limit_per_user" integer, "used_count" integer NOT NULL DEFAULT '0', "valid_from" TIMESTAMP WITH TIME ZONE NOT NULL, "valid_until" TIMESTAMP WITH TIME ZONE NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_fcbe9d72b60eed35f46dc35a682" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_coupon_code" ON "coupon"  ("code") WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon_usage" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "coupon_id" uuid NOT NULL, "user_id" uuid NOT NULL, "order_id" uuid NOT NULL, "discount_amount" numeric(18,2) NOT NULL, CONSTRAINT "PK_5727b2e426ee3e63c3f5e200e61" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_b02c45fe1025a39c446ab75526" ON "coupon_usage"  ("order_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_coupon_usage_coupon_user" ON "coupon_usage"  ("coupon_id", "user_id") `,
    );
    await queryRunner.query(`ALTER TABLE "cart" ADD "coupon_id" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_447b7e48ad18b8dbe8c791c5b8" ON "cart"  ("coupon_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "cart" ADD CONSTRAINT "FK_447b7e48ad18b8dbe8c791c5b8c" FOREIGN KEY ("coupon_id") REFERENCES "coupon"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" ADD CONSTRAINT "FK_2a59fd09f9a61cfa1e422be2445" FOREIGN KEY ("coupon_id") REFERENCES "coupon"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" ADD CONSTRAINT "FK_391794545181ad5bd68c700bffa" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" DROP CONSTRAINT "FK_391794545181ad5bd68c700bffa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" DROP CONSTRAINT "FK_2a59fd09f9a61cfa1e422be2445"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cart" DROP CONSTRAINT "FK_447b7e48ad18b8dbe8c791c5b8c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_447b7e48ad18b8dbe8c791c5b8"`,
    );
    await queryRunner.query(`ALTER TABLE "cart" DROP COLUMN "coupon_id"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_coupon_usage_coupon_user"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b02c45fe1025a39c446ab75526"`,
    );
    await queryRunner.query(`DROP TABLE "coupon_usage"`);
    await queryRunner.query(`DROP INDEX "public"."uq_coupon_code"`);
    await queryRunner.query(`DROP TABLE "coupon"`);
    await queryRunner.query(`DROP TYPE "public"."coupon_discount_type_enum"`);
  }
}
