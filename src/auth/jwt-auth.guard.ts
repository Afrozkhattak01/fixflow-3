import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC } from '../common/decorators';
import { AppRequest } from '../common/http';
import { trace } from '../common/trace';
import { UsersService } from '../users/users.service';

/** Global guard #1: authentication. Missing/invalid/expired token -> 401. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    trace('2a guard', 'JwtAuthGuard (global)');
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const req = context.switchToHttp().getRequest<AppRequest>();
    const header = req.headers.authorization;
    const [scheme, token] = typeof header === 'string' ? header.split(' ') : [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Missing or malformed bearer token');
    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = typeof payload.sub === 'number' ? await this.users.findById(payload.sub) : undefined;
    if (!user) throw new UnauthorizedException('Invalid or expired token');
    req.user = { id: user.id, email: user.email, role: user.role }; // role is read from the store, not the token
    return true;
  }
}
