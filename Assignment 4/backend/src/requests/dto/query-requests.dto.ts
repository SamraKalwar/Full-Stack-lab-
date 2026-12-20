import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { RequestStatus } from '../../common/enums/request-status.enum';
import { ToStrictInt, TrimString } from '../../common/utils/transforms';

export class QueryRequestsDto {
  @IsOptional()
  @TrimString()
  @IsString()
  search?: string;

  @IsOptional()
  @ToStrictInt()
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(RequestPriority)
  priority?: RequestPriority;

  @IsOptional()
  @ToStrictInt()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @ToStrictInt()
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
