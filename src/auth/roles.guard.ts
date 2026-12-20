import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC, ROLES_KEY } from '../common/decorators';
import { Role } from '../common/enums';
import { AppRequest } from '../common/http';
import { trace } from '../common/trace';

/** Global guard #2: role check driven by @Roles(). Runs after JwtAuthGuard. Ownership is NOT checked here. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    trace('2b guard', 'RolesGuard (global)');
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (!roles || roles.length === 0) return true;
    const user = context.switchToHttp().getRequest<AppRequest>().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('Your role is not allowed to perform this action');
    return true;
  }
}
