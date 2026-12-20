import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Response } from 'express';
import { AppRequest } from './http';
import { requestContext, trace } from './trace';

/**
 * Stage 1 of the lifecycle. Generates the request id, exposes it as X-Request-Id and logs
 * method/path/status/duration when the response finishes. Because it listens for the response
 * 'finish' event it also logs requests rejected by guards or pipes that never reach the
 * interceptor. Only the path is logged: no query string, headers, body or tokens.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: AppRequest, res: Response, next: NextFunction) {
    const requestId = randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const path = (req.originalUrl || req.url).split('?')[0];
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      this.logger.log(`[${requestId}] ${req.method} ${path} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });

    const traced = req.method === 'GET' && path === '/api/requests';
    requestContext.run({ requestId, trace: traced }, () => {
      trace('1 middleware', 'request id generated, X-Request-Id set');
      next();
    });
  }
}
