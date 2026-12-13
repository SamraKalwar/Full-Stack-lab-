import { IsString, IsNotEmpty, IsNumber, IsPositive, Min, IsOptional } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'Product name is required' })
  name: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsNumber()
  @IsPositive({ message: 'Price must be greater than 0' })
  price: number;

  @IsNumber()
  @Min(0, { message: 'Stock must be >= 0' })
  stock: number;
}
