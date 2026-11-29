import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthModule } from './health/health.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './auth/auth.module';
import { ShopsModule } from './shops/shops.module';
import { ProductsModule } from './products/products.module';
import { QualityCheckModule } from './quality-check/quality-check.module';
import { ShoppingPlannerModule } from './shopping-planner/shopping-planner.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { AssistantModule } from './assistant/assistant.module';
import { ReservationsModule } from './reservations/reservations.module';
import { WebsocketsModule } from './websockets/websockets.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../.env' }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('POSTGRES_HOST') || 'localhost',
        port: Number(config.get('POSTGRES_PORT')),
        username: config.get('POSTGRES_USER'),
        password: config.get('POSTGRES_PASSWORD'),
        database: config.get('POSTGRES_DB'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
        ssl: config.get('POSTGRES_SSL') === 'true' ? { rejectUnauthorized: false } : false,
        // synchronize is intentionally false in production.
        // Set DB_SYNC=true in .env for local development only.
        synchronize: config.get('DB_SYNC') === 'true',
        migrationsRun: config.get('DB_SYNC') !== 'true',
      }),
    }),
    RedisModule,
    HealthModule,
    AuthModule,
    ShopsModule,
    ProductsModule,
    ReservationsModule,
    WebsocketsModule,
    AssistantModule,
    RecommendationsModule,
    ShoppingPlannerModule,
    QualityCheckModule,
  ],
})
export class AppModule {}
