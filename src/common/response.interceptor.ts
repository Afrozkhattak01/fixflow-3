import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, catchError, map, throwError } from 'rxjs';
import { AppRequest } from './http';
import { trace } from './trace';

/**
 * Wraps successful results as { success: true, data, requestId }. The HTTP status is untouched
 * (set by Nest/@HttpCode). Errors are re-thrown unchanged so Nest's exception layer builds the
 * standard error body. Already-wrapped payloads are never wrapped twice.
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    trace('3 interceptor (entry)', 'before handler');
    const req = context.switchToHttp().getRequest<AppRequest>();
    return next.handle().pipe(
      map((data) => {
        trace('7 interceptor (return)', 'wrapping response');
        if (data && typeof data === 'object' && (data as any).success === true && 'requestId' in (data as any)) {
          return data;
        }
        return { success: true, data: data === undefined ? null : data, requestId: req.requestId };
      }),
      catchError((err) => {
        trace('7 interceptor (error)', 'exception passed through unchanged');
        return throwError(() => err);
      }),
    );
  }
}
