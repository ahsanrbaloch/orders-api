import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import redisConfig from './config/redis.config';
import { DatabaseModule } from './database/database.module';
import { RedisModule } from './redis/redis.module';
import { EventsModule } from './events/events.module';
import { OrdersModule } from './modules/orders/orders.module';
import { HealthModule } from './modules/health/health.module';
import { CorrelationContextService } from './common/storage/correlation-context';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig],
      envFilePath: ['.env', '.env.local'],
    }),
    DatabaseModule,
    RedisModule,
    EventsModule,
    OrdersModule,
    HealthModule,
  ],
  providers: [CorrelationContextService],
  exports: [CorrelationContextService],
})
export class AppModule {}
