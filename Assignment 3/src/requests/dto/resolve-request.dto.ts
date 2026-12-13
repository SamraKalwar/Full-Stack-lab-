import { IsString, Length } from 'class-validator';
import { TrimString } from '../../common/utils/transforms';

export class ResolveRequestDto {
  @TrimString()
  @IsString()
  @Length(20, 1000)
  resolutionNote!: string;
}
