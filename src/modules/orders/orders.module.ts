import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { Order } from './entities/order.entity';
import { Outbox } from './entities/outbox.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Order, Outbox])],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
