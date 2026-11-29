import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema migration.
 * Uses CREATE TABLE IF NOT EXISTS so it is safe to run against an already-
 * initialised database (synchronize:true created the tables previously).
 */
export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id"        uuid              NOT NULL DEFAULT uuid_generate_v4(),
        "email"     character varying NOT NULL,
        "password"  character varying NOT NULL,
        "role"      character varying NOT NULL DEFAULT 'customer',
        "createdAt" TIMESTAMP         NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "shops" (
        "id"        uuid              NOT NULL DEFAULT uuid_generate_v4(),
        "name"      character varying NOT NULL,
        "address"   character varying NOT NULL,
        "ownerId"   character varying NOT NULL,
        "latitude"  double precision,
        "longitude" double precision,
        "createdAt" TIMESTAMP         NOT NULL DEFAULT now(),
        CONSTRAINT "PK_shops" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "products" (
        "id"          uuid              NOT NULL DEFAULT uuid_generate_v4(),
        "name"        character varying NOT NULL,
        "description" character varying NOT NULL,
        "category"    character varying NOT NULL,
        "shopId"      character varying NOT NULL,
        "createdAt"   TIMESTAMP         NOT NULL DEFAULT now(),
        CONSTRAINT "PK_products" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "product_variants" (
        "id"        uuid             NOT NULL DEFAULT uuid_generate_v4(),
        "productId" character varying NOT NULL,
        "size"      character varying NOT NULL,
        "color"     character varying NOT NULL,
        "price"     numeric          NOT NULL,
        "stock"     integer          NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP        NOT NULL DEFAULT now(),
        CONSTRAINT "PK_product_variants" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reservations" (
        "id"             uuid                     NOT NULL DEFAULT uuid_generate_v4(),
        "variantId"      character varying         NOT NULL,
        "customerId"     character varying         NOT NULL,
        "status"         character varying         NOT NULL DEFAULT 'pending',
        "idempotencyKey" character varying,
        "expiresAt"      TIMESTAMP WITH TIME ZONE  NOT NULL,
        "createdAt"      TIMESTAMP WITH TIME ZONE  NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reservations" PRIMARY KEY ("id")
      )
    `);

    // Idempotency unique index (partial — only where key is not null)
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_reservations_customer_idempotency"
        ON "reservations" ("customerId", "idempotencyKey")
        WHERE "idempotencyKey" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "inventory_events" (
        "id"            uuid              NOT NULL DEFAULT uuid_generate_v4(),
        "variantId"     character varying NOT NULL,
        "eventType"     character varying NOT NULL,
        "quantityChange" integer          NOT NULL,
        "previousStock" integer          NOT NULL,
        "newStock"      integer          NOT NULL,
        "reservationId" character varying,
        "createdAt"     TIMESTAMP         NOT NULL DEFAULT now(),
        CONSTRAINT "PK_inventory_events" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quality_checks" (
        "id"              uuid              NOT NULL DEFAULT uuid_generate_v4(),
        "reservationId"   character varying NOT NULL,
        "customerId"      character varying NOT NULL,
        "variantId"       character varying NOT NULL,
        "sizeMatchesLabel" boolean          NOT NULL DEFAULT false,
        "noDefects"       boolean          NOT NULL DEFAULT false,
        "colorAsListed"   boolean          NOT NULL DEFAULT false,
        "fabric"          integer          NOT NULL,
        "fit"             integer          NOT NULL,
        "appearance"      integer          NOT NULL,
        "value"           integer          NOT NULL,
        "createdAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_quality_checks" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_quality_checks_reservation" UNIQUE ("reservationId")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "quality_checks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "inventory_events"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_reservations_customer_idempotency"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reservations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "product_variants"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "shops"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
