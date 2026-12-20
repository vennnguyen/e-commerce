import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateI18n1797737504721 implements MigrationInterface {
  name = 'CreateI18n1797737504721';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "locale" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(10) NOT NULL, "name" character varying(100) NOT NULL, "native_name" character varying(100), "is_default" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "display_order" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_03f3269461e7b003dca6b1699f4" UNIQUE ("code"), CONSTRAINT "PK_4b7a3ebe8ec48f1bb2c4b80e349" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_locale_default" ON "locale"  ("is_default") WHERE "is_default" = true`,
    );
    await queryRunner.query(
      `CREATE TABLE "category_translation" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "category_id" uuid NOT NULL, "name" character varying(150) NOT NULL, "description" text, CONSTRAINT "PK_eeafea0891382f348c30a2a6bc2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f2502235c055849c0073d1ec94" ON "category_translation"  ("locale_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_category_translation" ON "category_translation"  ("category_id", "locale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_translation" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "product_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "short_description" text, "description" text, CONSTRAINT "PK_62d00fbc92e7a495701d6fee9d5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d4f184eb68dbfb4ca5b7b44e20" ON "product_translation"  ("locale_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_product_translation" ON "product_translation"  ("product_id", "locale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_option_translation" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "option_id" uuid NOT NULL, "name" character varying(255) NOT NULL, CONSTRAINT "PK_69c79a84baabcad3c7328576ac0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5d1653dfb04a579a31fb99f6c6" ON "product_option_translation"  ("locale_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_product_option_translation" ON "product_option_translation"  ("option_id", "locale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_option_value_translation" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "option_value_id" uuid NOT NULL, "label" character varying(255) NOT NULL, CONSTRAINT "PK_30da06ff40697d7c11fc557b1ba" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c26495da16ff694bea40afb047" ON "product_option_value_translation"  ("locale_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_product_option_value_translation" ON "product_option_value_translation"  ("option_value_id", "locale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_attribute_translation" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "attribute_id" uuid NOT NULL, "attr_key" character varying(255) NOT NULL, "attr_value" text NOT NULL, "attr_group" character varying(255), CONSTRAINT "PK_87341271536f3f606a9b8c30dec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6d80a688355f16f0d819ca2c54" ON "product_attribute_translation"  ("locale_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_product_attribute_translation" ON "product_attribute_translation"  ("attribute_id", "locale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "locale_config" ("id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locale_id" uuid NOT NULL, "source" character varying(50) NOT NULL, "config_json" jsonb NOT NULL, CONSTRAINT "PK_afd644b45f180e5d786090ee48a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_locale_config_locale_source" ON "locale_config"  ("locale_id", "source") `,
    );
    await queryRunner.query(
      `ALTER TABLE "category_translation" ADD CONSTRAINT "FK_f2502235c055849c0073d1ec945" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "category_translation" ADD CONSTRAINT "FK_e2c538aafd6262f061936460f1d" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_translation" ADD CONSTRAINT "FK_d4f184eb68dbfb4ca5b7b44e201" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_translation" ADD CONSTRAINT "FK_045befe4da0d3c207a981f4e88b" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_translation" ADD CONSTRAINT "FK_5d1653dfb04a579a31fb99f6c6d" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_translation" ADD CONSTRAINT "FK_53fb4c8ee71f7ec254b50827df8" FOREIGN KEY ("option_id") REFERENCES "product_option"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_value_translation" ADD CONSTRAINT "FK_c26495da16ff694bea40afb047e" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_value_translation" ADD CONSTRAINT "FK_30a996820e946223f3037389b1d" FOREIGN KEY ("option_value_id") REFERENCES "product_option_value"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_attribute_translation" ADD CONSTRAINT "FK_6d80a688355f16f0d819ca2c540" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_attribute_translation" ADD CONSTRAINT "FK_cb93d4c67a5dcd6aeff5ec3122a" FOREIGN KEY ("attribute_id") REFERENCES "product_attribute"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "locale_config" ADD CONSTRAINT "FK_230774222b5a337103e5e17eb11" FOREIGN KEY ("locale_id") REFERENCES "locale"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // 'vi' is the language of the catalog's own columns (DEFAULT_LOCALE).
    await queryRunner.query(`INSERT INTO "locale" ("id", "code", "name", "native_name", "is_default", "is_active", "display_order") VALUES
            ('0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f5001', 'vi', 'Vietnamese', 'Tiếng Việt', true, true, 0),
            ('0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f5002', 'en', 'English', 'English', false, true, 1)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "locale_config" DROP CONSTRAINT "FK_230774222b5a337103e5e17eb11"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_attribute_translation" DROP CONSTRAINT "FK_cb93d4c67a5dcd6aeff5ec3122a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_attribute_translation" DROP CONSTRAINT "FK_6d80a688355f16f0d819ca2c540"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_value_translation" DROP CONSTRAINT "FK_30a996820e946223f3037389b1d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_value_translation" DROP CONSTRAINT "FK_c26495da16ff694bea40afb047e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_translation" DROP CONSTRAINT "FK_53fb4c8ee71f7ec254b50827df8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_option_translation" DROP CONSTRAINT "FK_5d1653dfb04a579a31fb99f6c6d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_translation" DROP CONSTRAINT "FK_045befe4da0d3c207a981f4e88b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_translation" DROP CONSTRAINT "FK_d4f184eb68dbfb4ca5b7b44e201"`,
    );
    await queryRunner.query(
      `ALTER TABLE "category_translation" DROP CONSTRAINT "FK_e2c538aafd6262f061936460f1d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "category_translation" DROP CONSTRAINT "FK_f2502235c055849c0073d1ec945"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_locale_config_locale_source"`,
    );
    await queryRunner.query(`DROP TABLE "locale_config"`);
    await queryRunner.query(
      `DROP INDEX "public"."uq_product_attribute_translation"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6d80a688355f16f0d819ca2c54"`,
    );
    await queryRunner.query(`DROP TABLE "product_attribute_translation"`);
    await queryRunner.query(
      `DROP INDEX "public"."uq_product_option_value_translation"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c26495da16ff694bea40afb047"`,
    );
    await queryRunner.query(`DROP TABLE "product_option_value_translation"`);
    await queryRunner.query(
      `DROP INDEX "public"."uq_product_option_translation"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5d1653dfb04a579a31fb99f6c6"`,
    );
    await queryRunner.query(`DROP TABLE "product_option_translation"`);
    await queryRunner.query(`DROP INDEX "public"."uq_product_translation"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d4f184eb68dbfb4ca5b7b44e20"`,
    );
    await queryRunner.query(`DROP TABLE "product_translation"`);
    await queryRunner.query(`DROP INDEX "public"."uq_category_translation"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f2502235c055849c0073d1ec94"`,
    );
    await queryRunner.query(`DROP TABLE "category_translation"`);
    await queryRunner.query(`DROP INDEX "public"."uq_locale_default"`);
    await queryRunner.query(`DROP TABLE "locale"`);
  }
}
