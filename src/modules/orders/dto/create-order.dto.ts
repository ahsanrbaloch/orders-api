import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsObject } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({
    description: 'Optional metadata for the order',
    required: false,
    example: {},
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
