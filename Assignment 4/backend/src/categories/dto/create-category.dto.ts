import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';
import { TrimString } from '../../common/utils/transforms';

export class CreateCategoryDto {
  @TrimString()
  @IsString()
  @Length(3, 50)
  name!: string;

  @TrimString()
  @IsString()
  @Length(10, 300)
  description!: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
