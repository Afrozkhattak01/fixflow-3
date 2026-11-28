import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform, ValidationPipe } from '@nestjs/common';
import { trace } from './trace';

/** Strict positive-integer route id: rejects "abc", "1.5", "1e3", "0", "-4", " 7". */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
      throw new BadRequestException('Validation failed: id must be a positive integer');
    }
    return Number(value);
  }
}

/** The global ValidationPipe, with a trace hook used by the lifecycle demonstration. */
export class TracingValidationPipe extends ValidationPipe {
  async transform(value: any, metadata: ArgumentMetadata) {
    if (metadata.type !== 'custom') trace('4 pipe', `ValidationPipe (${metadata.type})`);
    // Route params are validated strictly by ParseIdPipe on the raw string; the global pipe must not
    // coerce them first (it would turn "1e3" into 1000 before ParseIdPipe sees it).
    if (metadata.type === 'param') return value;
    return super.transform(value, metadata);
  }
}

export const createGlobalValidationPipe = () =>
  new TracingValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });
