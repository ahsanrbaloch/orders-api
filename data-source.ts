import { DataSource } from 'typeorm';
import { Order } from './src/modules/orders/entities/order.entity';
import { Outbox } from './src/modules/orders/entities/outbox.entity';

export const AppDataSource = new DataSource({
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
});
