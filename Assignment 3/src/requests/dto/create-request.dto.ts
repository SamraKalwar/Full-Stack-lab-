import { IsEnum, IsInt, IsString, Length, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { TrimString } from '../../common/utils/transforms';

export class CreateRequestDto {
  @TrimString()
  @IsString()
  @Length(5, 100)
  title!: string;

  @TrimString()
  @IsString()
  @Length(20, 1000)
  description!: string;

  @IsInt()
  @Min(1)
  categoryId!: number;

  @TrimString()
  @IsString()
  @Length(2, 80)
  building!: string;

  @TrimString()
  @IsString()
  @Length(1, 30)
  room!: string;

  @IsEnum(RequestPriority)
  priority!: RequestPriority;
}
