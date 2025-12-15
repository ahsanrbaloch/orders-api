import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../enums/order-status.enum';

export class OrderResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'tenant-123' })
  tenantId: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.DRAFT })
  status: OrderStatus;

  @ApiProperty({ example: 1 })
  version: number;

  @ApiProperty({ example: 1234, nullable: true })
  totalCents: number | null;

  @ApiProperty({ example: '2025-01-26T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2025-01-26T10:30:00Z' })
  updatedAt: string;
}
