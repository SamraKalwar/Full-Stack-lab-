import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { Role } from '../common/enums/role.enum';
import { JwtTokenPayload } from '../common/guards/jwt-auth.guard';
import { FixFlowStore } from '../storage/fixflow-store.interface';
import { SafeUser, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<SafeUser> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.store.withTransaction(async (tx) => {
      const existing = await tx.findUserByEmail(normalizedEmail);
      if (existing) {
        throw new ConflictException('An account with this email already exists');
      }

      const created = await tx.createUser({
        fullName: dto.fullName,
        email: normalizedEmail,
        passwordHash,
        role: Role.REQUESTER,
        supportedCategoryIds: [],
      });

      return this.usersService.toSafeUser(created);
    });
  }

  async login(dto: LoginDto): Promise<{ accessToken: string; user: SafeUser }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const secret = this.configService.get<string>(
      'JWT_SECRET',
      'fixflow-dev-secret-change-in-production',
    );
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '1h');

    const accessToken = await this.jwtService.signAsync(payload, {
      secret,
      expiresIn,
    });

    return {
      accessToken,
      user: this.usersService.toSafeUser(user),
    };
  }
}
