import { IsString, Length } from 'class-validator';
import { TrimString } from '../../common/utils/transforms';

export class ReopenRequestDto {
  @TrimString()
  @IsString()
  @Length(10, 500)
  reason!: string;
}
