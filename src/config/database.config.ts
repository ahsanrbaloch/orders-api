import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Order } from '../modules/orders/entities/order.entity';
import { Outbox } from '../modules/orders/entities/outbox.entity';

export default registerAs(
  'database',
  (): TypeOrmModuleOptions => ({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT, 10) || 5432,
    username: process.env.DATABASE_USER || 'orders',
    password: process.env.DATABASE_PASSWORD || 'orders',
    database: process.env.DATABASE_NAME || 'orders_dev',
    entities: [Order, Outbox],
    migrations: ['dist/database/migrations/*.js'],
    synchronize: false,
    logging: process.env.NODE_ENV === 'development',
  }),
);
