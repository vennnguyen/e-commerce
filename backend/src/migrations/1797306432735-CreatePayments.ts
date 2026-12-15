import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePayments1797306432735 implements MigrationInterface {
  name = 'CreatePayments1797306432735';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."payment_payment_method_enum" AS ENUM('cod', 'bank_transfer', 'vnpay', 'momo', 'zalopay')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_status_enum" AS ENUM('pending', 'completed', 'failed', 'cancelled', 'expired', 'refunded')`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "order_id" uuid NOT NULL, "user_id" uuid, "payment_method" "public"."payment_payment_method_enum" NOT NULL, "status" "public"."payment_status_enum" NOT NULL DEFAULT 'pending', "amount" numeric(18,2) NOT NULL, "payos_order_code" bigint, "payment_link_id" character varying(100), "checkout_url" text, "qr_code" text, "expires_at" TIMESTAMP WITH TIME ZONE, "transaction_id" character varying(255), "note" character varying(500), "paid_at" TIMESTAMP WITH TIME ZONE, "cancelled_at" TIMESTAMP WITH TIME ZONE, "refunded_at" TIMESTAMP WITH TIME ZONE, "provider_data" jsonb, CONSTRAINT "PK_fcaec7df5adf9cac408c686b2ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c66c60a17b56ec882fcd8ec770" ON "payment"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3af0086da18f32ac05a52e5639" ON "payment"  ("status") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d99e4ea087caaf1bc443e47269" ON "payment"  ("payos_order_code") WHERE "payos_order_code" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_order_created" ON "payment"  ("order_id", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" ADD CONSTRAINT "FK_f5221735ace059250daac9d9803" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" ADD CONSTRAINT "FK_c66c60a17b56ec882fcd8ec770b" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    // payOS orderCode: a number per payment link (not generated from entities).
    await queryRunner.query(
      `CREATE SEQUENCE "payos_order_code_seq" START WITH 1000001`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP SEQUENCE "payos_order_code_seq"`);
    await queryRunner.query(
      `ALTER TABLE "payment" DROP CONSTRAINT "FK_c66c60a17b56ec882fcd8ec770b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" DROP CONSTRAINT "FK_f5221735ace059250daac9d9803"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_payment_order_created"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d99e4ea087caaf1bc443e47269"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3af0086da18f32ac05a52e5639"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c66c60a17b56ec882fcd8ec770"`,
    );
    await queryRunner.query(`DROP TABLE "payment"`);
    await queryRunner.query(`DROP TYPE "public"."payment_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."payment_payment_method_enum"`);
  }
}
