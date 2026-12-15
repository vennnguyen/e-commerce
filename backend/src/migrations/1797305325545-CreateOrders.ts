import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrders1797305325545 implements MigrationInterface {
  name = 'CreateOrders1797305325545';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Order numbers (DH + yyMMdd + 6 digits) come from this sequence.
    await queryRunner.query(`CREATE SEQUENCE "order_number_seq"`);
    await queryRunner.query(
      `CREATE TABLE "order_item" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "order_id" uuid NOT NULL, "product_id" uuid, "variant_id" uuid, "product_name" character varying(255) NOT NULL, "variant_name" character varying(255), "sku" character varying(255) NOT NULL, "image_key" character varying(500), "unit_price" numeric(18,2) NOT NULL, "quantity" integer NOT NULL, "line_total" numeric(18,2) NOT NULL, CONSTRAINT "PK_d01158fe15b1ead5c26fd7f4e90" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e9674a6053adbaa1057848cddf" ON "order_item"  ("order_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5e17c017aa3f5164cb2da5b1c6" ON "order_item"  ("product_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."orders_status_enum" AS ENUM('pending', 'confirmed', 'shipping', 'delivered', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."orders_payment_status_enum" AS ENUM('unpaid', 'pending', 'paid', 'refunded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."orders_payment_method_enum" AS ENUM('cod', 'bank_transfer', 'vnpay', 'momo', 'zalopay')`,
    );
    await queryRunner.query(
      `CREATE TABLE "orders" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "order_number" character varying(20) NOT NULL, "user_id" uuid, "status" "public"."orders_status_enum" NOT NULL DEFAULT 'pending', "payment_status" "public"."orders_payment_status_enum" NOT NULL DEFAULT 'unpaid', "payment_method" "public"."orders_payment_method_enum", "subtotal" numeric(18,2) NOT NULL, "discount_amount" numeric(18,2) NOT NULL DEFAULT '0', "shipping_fee" numeric(18,2) NOT NULL DEFAULT '0', "total_amount" numeric(18,2) NOT NULL, "coupon_id" uuid, "coupon_code" character varying(50), "customer_name" character varying(100) NOT NULL, "customer_phone" character varying(20) NOT NULL, "customer_email" text, "shipping_address" character varying(500) NOT NULL, "shipping_province_code" character varying(2), "shipping_ward_code" character varying(5), "customer_note" character varying(1000), "expires_at" TIMESTAMP WITH TIME ZONE, "confirmed_at" TIMESTAMP WITH TIME ZONE, "shipped_at" TIMESTAMP WITH TIME ZONE, "delivered_at" TIMESTAMP WITH TIME ZONE, "cancelled_at" TIMESTAMP WITH TIME ZONE, "cancel_reason" character varying(500), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_75eba1c6b1a66b09f2a97e6927" ON "orders"  ("order_number") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_775c9f06fc27ae3ff8fb26f2c4" ON "orders"  ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_892cef7cd3962597f0a1c00679" ON "orders"  ("payment_status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_orders_expiry" ON "orders"  ("expires_at") WHERE "status" = 'pending' AND "expires_at" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_orders_user_created" ON "orders"  ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" ADD CONSTRAINT "FK_e9674a6053adbaa1057848cddfa" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" ADD CONSTRAINT "FK_5e17c017aa3f5164cb2da5b1c6b" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" ADD CONSTRAINT "FK_6312e502a3cc8068671253bdbaf" FOREIGN KEY ("variant_id") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_a922b820eeef29ac1c6800e826a" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_6284f0f60e4cb96c12ff96f0f15" FOREIGN KEY ("coupon_id") REFERENCES "coupon"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" ADD CONSTRAINT "FK_b02c45fe1025a39c446ab755269" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coupon_usage" DROP CONSTRAINT "FK_b02c45fe1025a39c446ab755269"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_6284f0f60e4cb96c12ff96f0f15"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_a922b820eeef29ac1c6800e826a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" DROP CONSTRAINT "FK_6312e502a3cc8068671253bdbaf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" DROP CONSTRAINT "FK_5e17c017aa3f5164cb2da5b1c6b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_item" DROP CONSTRAINT "FK_e9674a6053adbaa1057848cddfa"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_orders_user_created"`);
    await queryRunner.query(`DROP INDEX "public"."idx_orders_expiry"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_892cef7cd3962597f0a1c00679"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_775c9f06fc27ae3ff8fb26f2c4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_75eba1c6b1a66b09f2a97e6927"`,
    );
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TYPE "public"."orders_payment_method_enum"`);
    await queryRunner.query(`DROP TYPE "public"."orders_payment_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5e17c017aa3f5164cb2da5b1c6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e9674a6053adbaa1057848cddf"`,
    );
    await queryRunner.query(`DROP TABLE "order_item"`);
    await queryRunner.query(`DROP SEQUENCE "order_number_seq"`);
  }
}
