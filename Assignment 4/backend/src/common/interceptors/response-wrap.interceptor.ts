import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { INSTRUMENT_LIFECYCLE_KEY } from '../constants/tokens';

export interface WrappedSuccessResponse<T> {
  success: true;
  data: T;
  requestId: string;
}

@Injectable()
export class ResponseWrapInterceptor<T>
  implements NestInterceptor<T, WrappedSuccessResponse<T>>
{
  private readonly logger = new Logger('Lifecycle');

  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<WrappedSuccessResponse<T>> {
    const request = context.switchToHttp().getRequest();
    const requestId: string = request.requestId ?? '';

    const isInstrumented =
      this.reflector.getAllAndOverride<boolean>(INSTRUMENT_LIFECYCLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;

    if (isInstrumented) {
      this.logger.log(
        `[Interceptor:ResponseWrapInterceptor] Entry before handler (requestId=${requestId})`,
      );
    }

    return next.handle().pipe(
      map((data) => {
        if (isInstrumented) {
          this.logger.log(
            `[Interceptor:ResponseWrapInterceptor] Return wrapping success response (requestId=${requestId})`,
          );
        }

        // Guard against wrapping a response twice
        if (
          data !== null &&
          typeof data === 'object' &&
          'success' in (data as Record<string, unknown>) &&
          'data' in (data as Record<string, unknown>) &&
          'requestId' in (data as Record<string, unknown>)
        ) {
          return data as unknown as WrappedSuccessResponse<T>;
        }

        return {
          success: true as const,
          data,
          requestId,
        };
      }),
      catchError((err) => {
        if (isInstrumented) {
          const status = err?.getStatus ? err.getStatus() : 500;
          this.logger.warn(
            `[Interceptor:ResponseWrapInterceptor] Error caught status=${status}; passing standard exception through (requestId=${requestId})`,
          );
        }
        return throwError(() => err);
      }),
    );
  }
}
