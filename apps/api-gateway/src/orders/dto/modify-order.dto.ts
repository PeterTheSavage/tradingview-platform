import { IsString, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ModifyOrderDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Min(0)
  quantity?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Min(0)
  price?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Min(0)
  stopPrice?: string;
}
