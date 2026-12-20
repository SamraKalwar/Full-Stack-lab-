import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

export interface RequestWithContext extends Request {
  requestId?: string;
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly httpLogger = new Logger('HttpRequest');
  private readonly lifecycleLogger = new Logger('Lifecycle');

  use(req: RequestWithContext, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const startNs = process.hrtime.bigint();
    const method = req.method;
    const path = req.originalUrl || req.url;

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const isInstrumentedRoute = method === 'POST' && path.split('?')[0] === '/api/requests';
    if (isInstrumentedRoute) {
      this.lifecycleLogger.log(
        `[Middleware:RequestContextMiddleware] Enter ${method} ${path} (requestId=${requestId})`,
      );
    }

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const statusCode = res.statusCode;

      this.httpLogger.log(
        `${method} ${path} ${statusCode} ${durationMs.toFixed(2)}ms requestId=${requestId}`,
      );

      if (isInstrumentedRoute) {
        this.lifecycleLogger.log(
          `[Middleware:RequestContextMiddleware] ResponseFinish ${method} ${path} status=${statusCode} duration=${durationMs.toFixed(2)}ms (requestId=${requestId})`,
        );
      }
    });

    next();
  }
}
