import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  Query,
  Headers,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { Tenant } from '../../common/decorators/tenant.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { ConfirmOrderDto } from './dto/confirm-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { PaginatedResponseDto } from './dto/paginated-response.dto';
import { ListOrdersDto } from './dto/list-orders.dto';

@ApiTags('orders')
@Controller('api/v1/orders')
@UseGuards(TenantGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new draft order (idempotent)' })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: true,
    description: 'Tenant identifier',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Unique key for idempotent requests (1-hour TTL)',
  })
  @ApiHeader({
    name: 'X-Request-ID',
    required: false,
    description: 'Correlation ID for request tracing',
  })
  @ApiResponse({
    status: 201,
    description: 'Order created successfully',
    type: OrderResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Idempotency key conflict (same key, different body)',
  })
  async create(
    @Tenant() tenantId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() createOrderDto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    if (!idempotencyKey) {
      throw new BadRequestException({
        code: 'MISSING_IDEMPOTENCY_KEY',
        message: 'Idempotency-Key header is required',
      });
    }

    return this.ordersService.createOrder(tenantId, idempotencyKey, createOrderDto);
  }

  @Patch(':id/confirm')
  @ApiOperation({
    summary: 'Confirm order with total amount (optimistic locking)',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: true,
    description: 'Tenant identifier',
  })
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'Expected version for optimistic locking',
    schema: { type: 'string', example: '1' },
  })
  @ApiHeader({
    name: 'X-Request-ID',
    required: false,
    description: 'Correlation ID for request tracing',
  })
  @ApiParam({
    name: 'id',
    description: 'Order UUID',
    type: 'string',
  })
  @ApiResponse({
    status: 200,
    description: 'Order confirmed successfully',
    type: OrderResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Order not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Version conflict (stale If-Match)',
  })
  @ApiResponse({
    status: 412,
    description: 'Precondition failed (invalid state transition)',
  })
  async confirm(
    @Param('id') id: string,
    @Tenant() tenantId: string,
    @Headers('if-match') ifMatch: string,
    @Body() confirmOrderDto: ConfirmOrderDto,
  ): Promise<OrderResponseDto> {
    if (!ifMatch) {
      throw new BadRequestException({
        code: 'MISSING_IF_MATCH',
        message: 'If-Match header is required',
      });
    }

    const expectedVersion = parseInt(ifMatch, 10);
    if (isNaN(expectedVersion)) {
      throw new BadRequestException({
        code: 'INVALID_IF_MATCH',
        message: 'If-Match header must be a valid integer',
      });
    }

    return this.ordersService.confirmOrder(
      id,
      tenantId,
      expectedVersion,
      confirmOrderDto,
    );
  }

  @Post(':id/close')
  @ApiOperation({
    summary: 'Close order and write to transactional outbox',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: true,
    description: 'Tenant identifier',
  })
  @ApiHeader({
    name: 'X-Request-ID',
    required: false,
    description: 'Correlation ID for request tracing',
  })
  @ApiParam({
    name: 'id',
    description: 'Order UUID',
    type: 'string',
  })
  @ApiResponse({
    status: 200,
    description: 'Order closed successfully',
    type: OrderResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Order not found',
  })
  @ApiResponse({
    status: 412,
    description: 'Precondition failed (order not confirmed)',
  })
  async close(
    @Param('id') id: string,
    @Tenant() tenantId: string,
  ): Promise<OrderResponseDto> {
    return this.ordersService.closeOrder(id, tenantId);
  }

  @Get()
  @ApiOperation({ summary: 'List orders with keyset pagination' })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: true,
    description: 'Tenant identifier',
  })
  @ApiHeader({
    name: 'X-Request-ID',
    required: false,
    description: 'Correlation ID for request tracing',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of items per page (default: 20, max: 100)',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    type: String,
    description: 'Cursor for pagination (base64 encoded)',
  })
  @ApiResponse({
    status: 200,
    description: 'Orders retrieved successfully',
    type: PaginatedResponseDto,
  })
  async list(
    @Tenant() tenantId: string,
    @Query() query: ListOrdersDto,
  ): Promise<PaginatedResponseDto> {
    return this.ordersService.listOrders(
      tenantId,
      query.limit || 20,
      query.cursor,
    );
  }
}
