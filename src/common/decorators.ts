import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { ValidateIf } from 'class-validator';
import { AppRequest } from './http';
import { Role } from './enums';

export const IS_PUBLIC = 'isPublic';
export const ROLES_KEY = 'roles';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Actor identity always comes from the verified token, never from the body. */
export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AppRequest>().user;
});

/** Trim human-readable text before validation (non-strings are left for the validators to reject). */
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** Normalise e-mail addresses: trim + lower-case. */
export const NormalizeEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

/**
 * Explicit numeric conversion for query strings. Only plain base-10 integers are converted;
 * "1.5", "abc", "1e1", "" and arrays are passed through unchanged so @IsInt rejects them.
 */
export const ToInt = () =>
  Transform(({ value }) =>
    typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value,
  );

/** Field may be absent; if present (even null) it must satisfy the other validators. */
export const Optional = () => ValidateIf((_o, v) => v !== undefined);
