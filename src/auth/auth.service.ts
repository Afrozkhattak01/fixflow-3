import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    // Hash first (async), then do the indivisible uniqueness check + insert inside UsersService.
    const hash = await bcrypt.hash(dto.password, 10);
    const user = this.users.createRequester(dto.fullName, dto.email, hash);
    return this.users.toPublic(user);
  }

  async login(dto: LoginDto) {
    const user = this.users.findByEmail(dto.email);
    const ok = await bcrypt.compare(dto.password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role });
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '1h'),
      user: this.users.toPublic(user),
    };
  }
}
