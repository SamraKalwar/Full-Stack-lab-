import { IsString, IsIn } from 'class-validator';

export class UpdateOrderStatusDto {
  @IsString()
  @IsIn(['confirmed', 'shipped', 'delivered', 'cancelled'], {
    message: 'Status must be one of: confirmed, shipped, delivered, cancelled',
  })
  status: string;
}
