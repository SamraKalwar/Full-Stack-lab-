import { IsString, IsNumber, IsPositive, Min, IsOptional } from 'class-validator';

export class UpdateProductDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsNumber()
  @IsPositive({ message: 'Price must be greater than 0' })
  @IsOptional()
  price?: number;

  @IsNumber()
  @Min(0, { message: 'Stock must be >= 0' })
  @IsOptional()
  stock?: number;
}
