import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { createHash } from 'crypto';
import { Order } from './entities/order.entity';
import { Outbox } from './entities/outbox.entity';
import { OrderStatus } from './enums/order-status.enum';
import { RedisService } from '../../redis/redis.service';
import { EventPublisherService } from '../../events/event-publisher.service';
import { ConflictError } from '../../common/errors/conflict.error';
import { NotFoundError } from '../../common/errors/not-found.error';
import { PreconditionFailedError } from '../../common/errors/precondition-failed.error';
import { CreateOrderDto } from './dto/create-order.dto';
import { ConfirmOrderDto } from './dto/confirm-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { PaginatedResponseDto } from './dto/paginated-response.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(Outbox)
    private readonly outboxRepository: Repository<Outbox>,
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly eventPublisher: EventPublisherService,
  ) {}

  async createOrder(
    tenantId: string,
    idempotencyKey: string,
    body: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    const redisKey = `idempotency:${tenantId}:${idempotencyKey}`;
    const bodyHash = createHash('sha256')
      .update(JSON.stringify(body))
      .digest('hex');

    // Check Redis for idempotency
    const stored = await this.redisService.get(redisKey);
    if (stored) {
      const record = JSON.parse(stored);
      if (record.requestHash !== bodyHash) {
        throw new ConflictError(
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key reused with different body',
          { idempotencyKey },
        );
      }
      return record.response;
    }

    // Create order
    const order = this.orderRepository.create({
      tenantId,
      status: OrderStatus.DRAFT,
      version: 1,
    });

    const savedOrder = await this.orderRepository.save(order);
    const response = this.mapToResponse(savedOrder);

    // Store in Redis with 1h TTL
    await this.redisService.setex(
      redisKey,
      3600,
      JSON.stringify({
        requestHash: bodyHash,
        response,
        createdAt: new Date().toISOString(),
      }),
    );

    // Publish event
    await this.eventPublisher.publish({
      type: 'orders.created',
      orderId: savedOrder.id,
      tenantId,
      data: {},
    });

    return response;
  }

  async confirmOrder(
    id: string,
    tenantId: string,
    expectedVersion: number,
    dto: ConfirmOrderDto,
  ): Promise<OrderResponseDto> {
    const order = await this.orderRepository.findOne({
      where: { id, tenantId },
    });

    if (!order) {
      throw new NotFoundError('ORDER_NOT_FOUND', `Order with ID ${id} not found`, {
        orderId: id,
      });
    }

    if (order.version !== expectedVersion) {
      throw new ConflictError(
        'VERSION_CONFLICT',
        `Expected version ${expectedVersion}, got ${order.version}`,
        { orderId: id, expectedVersion, actualVersion: order.version },
      );
    }

    if (order.status !== OrderStatus.DRAFT) {
      throw new PreconditionFailedError(
        'INVALID_STATE',
        'Order must be in draft state to confirm',
        { orderId: id, currentStatus: order.status },
      );
    }

    // Update with version increment
    const result = await this.orderRepository.update(
      { id, tenantId, version: expectedVersion },
      {
        status: OrderStatus.CONFIRMED,
        totalCents: dto.totalCents,
        version: () => 'version + 1',
      },
    );

    if (result.affected === 0) {
      throw new ConflictError(
        'VERSION_CONFLICT',
        'Concurrent modification detected',
        { orderId: id },
      );
    }

    const updatedOrder = await this.orderRepository.findOne({
      where: { id, tenantId },
    });

    // Publish event
    await this.eventPublisher.publish({
      type: 'orders.confirmed',
      orderId: id,
      tenantId,
      data: { totalCents: dto.totalCents },
    });

    return this.mapToResponse(updatedOrder);
  }

  async closeOrder(id: string, tenantId: string): Promise<OrderResponseDto> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, {
        where: { id, tenantId },
      });

      if (!order) {
        throw new NotFoundError('ORDER_NOT_FOUND', `Order with ID ${id} not found`, {
          orderId: id,
        });
      }

      if (order.status !== OrderStatus.CONFIRMED) {
        throw new PreconditionFailedError(
          'INVALID_STATE',
          'Order must be confirmed before closing',
          { orderId: id, currentStatus: order.status },
        );
      }

      // Update order status to closed and increment version
      await queryRunner.manager.update(
        Order,
        { id },
        {
          status: OrderStatus.CLOSED,
          version: () => 'version + 1',
        },
      );

      // Insert outbox entry
      const outboxEntry = queryRunner.manager.create(Outbox, {
        eventType: 'orders.closed',
        orderId: id,
        tenantId,
        payload: {
          orderId: id,
          tenantId,
          totalCents: order.totalCents,
          closedAt: new Date().toISOString(),
        },
      });

      await queryRunner.manager.save(Outbox, outboxEntry);

      await queryRunner.commitTransaction();

      const updatedOrder = await this.orderRepository.findOne({
        where: { id, tenantId },
      });

      return this.mapToResponse(updatedOrder);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async listOrders(
    tenantId: string,
    limit: number,
    cursor?: string,
  ): Promise<PaginatedResponseDto> {
    let query = this.orderRepository
      .createQueryBuilder('order')
      .where('order.tenantId = :tenantId', { tenantId })
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .take(limit + 1);

    if (cursor) {
      const decoded = this.decodeCursor(cursor);
      query = query.andWhere(
        '(order.createdAt < :createdAt OR (order.createdAt = :createdAt AND order.id < :id))',
        { createdAt: decoded.createdAt, id: decoded.id },
      );
    }

    const items = await query.getMany();
    const hasMore = items.length > limit;
    const results = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? this.encodeCursor(results[results.length - 1]) : null;

    return {
      items: results.map((order) => this.mapToResponse(order)),
      nextCursor,
    };
  }

  private encodeCursor(order: Order): string {
    return Buffer.from(
      JSON.stringify({
        createdAt: order.createdAt.toISOString(),
        id: order.id,
      }),
    ).toString('base64');
  }

  private decodeCursor(cursor: string): { createdAt: string; id: string } {
    try {
      return JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Invalid cursor format',
      });
    }
  }

  private mapToResponse(order: Order): OrderResponseDto {
    return {
      id: order.id,
      tenantId: order.tenantId,
      status: order.status,
      version: order.version,
      totalCents: order.totalCents,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }
}
