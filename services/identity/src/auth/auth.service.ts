import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { verifyPassword } from '../users/password';
import { User } from '../users/user.entity';
import { TokenDto } from './login.dto';

// 8 hours, as in the API contract. The PoC has no refresh token: after that the user logs in again.
const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<TokenDto> {
    const user = await this.users.findOneBy({
      email: email.trim().toLowerCase(),
    });
    // Same answer for an unknown email, a wrong password and a pending account,
    // so the answer does not tell which emails are registered.
    if (
      !user?.passwordHash ||
      !(await verifyPassword(password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        // Only dealer admins carry it: the other services limit their data to that dealer.
        ...(user.role === 'dealer_admin' && {
          organizationId: user.organizationId,
        }),
      },
      { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME_SECONDS },
    );
    return { accessToken, expiresIn: TOKEN_LIFETIME_SECONDS };
  }
}
