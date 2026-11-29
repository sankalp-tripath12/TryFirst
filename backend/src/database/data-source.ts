import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Shop } from '../shops/entities/shop.entity';
import { Product } from '../products/entities/product.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { InventoryEvent } from '../inventory/entities/inventory-event.entity';
import { QualityRating } from '../quality-check/entities/quality-rating.entity';

/**
 * Standalone DataSource for TypeORM CLI commands:
 *   npx typeorm-ts-node-commonjs migration:run  -d src/database/data-source.ts
 *   npx typeorm-ts-node-commonjs migration:generate src/migrations/<Name> -d src/database/data-source.ts
 *   npx typeorm-ts-node-commonjs migration:revert -d src/database/data-source.ts
 *
 * Reads the same environment variables as the NestJS app.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  username: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  database: process.env.POSTGRES_DB || 'tryfirst',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  synchronize: false,
  logging: false,
  entities: [User, Shop, Product, ProductVariant, Reservation, InventoryEvent, QualityRating],
  migrations: [__dirname + '/../migrations/*{.ts,.js}'],
});
