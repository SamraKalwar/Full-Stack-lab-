import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { TrimString } from '../../common/utils/transforms';

export class CreateFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @TrimString()
  @IsString()
  @Length(1, 500)
  comment?: string;
}
