import { IsString, IsEnum, IsOptional, IsBoolean, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { OrderSide, OrderType, TimeInForce } from '@trading-platform/shared-types';

export class CreateOrderDto {
  @ApiProperty({ example: 'BTCUSDT' })
  @IsString()
  symbol: string;

  @ApiProperty({ enum: OrderSide })
  @IsEnum(OrderSide)
  side: OrderSide;

  @ApiProperty({ enum: OrderType })
  @IsEnum(OrderType)
  type: OrderType;

  @ApiProperty({ example: '0.01' })
  @IsString()
  quantity: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @ValidateIf((o) => o.type === OrderType.LIMIT || o.type === OrderType.STOP_LIMIT)
  price?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @ValidateIf((o) => o.type === OrderType.STOP || o.type === OrderType.STOP_LIMIT)
  stopPrice?: string;

  @ApiProperty({ enum: TimeInForce, required: false })
  @IsOptional()
  @IsEnum(TimeInForce)
  timeInForce?: TimeInForce;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  reduceOnly?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  postOnly?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  clientOrderId?: string;
}
