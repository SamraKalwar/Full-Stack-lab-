import { IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { TrimString } from '../../common/utils/transforms';

export class UpdateRequestDto {
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(5, 100)
  title?: string;

  @IsOptional()
  @TrimString()
  @IsString()
  @Length(20, 1000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @TrimString()
  @IsString()
  @Length(2, 80)
  building?: string;

  @IsOptional()
  @TrimString()
  @IsString()
  @Length(1, 30)
  room?: string;

  @IsOptional()
  @IsEnum(RequestPriority)
  priority?: RequestPriority;
}
