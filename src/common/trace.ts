import { AsyncLocalStorage } from 'async_hooks';
import { Logger } from '@nestjs/common';

/**
 * Per-request context (NOT stored in singleton fields). Used for the request id and for the
 * lifecycle instrumentation of ONE route: GET /api/requests.
 */
export interface RequestCtx {
  requestId: string;
  trace: boolean;
}
export const requestContext = new AsyncLocalStorage<RequestCtx>();
const logger = new Logger('Lifecycle');

export function trace(stage: string, detail?: string): void {
  const ctx = requestContext.getStore();
  if (!ctx?.trace) return;
  logger.log(`[${ctx.requestId}] ${stage}${detail ? ` - ${detail}` : ''}`);
}
