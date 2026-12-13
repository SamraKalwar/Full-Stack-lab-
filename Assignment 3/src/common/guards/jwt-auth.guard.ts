import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { FIXFLOW_STORE, INSTRUMENT_LIFECYCLE_KEY } from '../constants/tokens';
import { Role } from '../enums/role.enum';
import { FixFlowStore } from '../../storage/fixflow-store.interface';
import { AuthenticatedUser } from '../decorators/current-user.decorator';

export interface JwtTokenPayload {
  sub: number;
  email: string;
  role: Role;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger('Lifecycle');

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const isInstrumented =
      this.reflector.getAllAndOverride<boolean>(INSTRUMENT_LIFECYCLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;

    if (isInstrumented) {
      this.logger.log(
        `[Guard:JwtAuthGuard] Enter (requestId=${request.requestId ?? 'n/a'})`,
      );
    }

    const authHeader: unknown = request.headers?.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      if (isInstrumented) {
        this.logger.warn(
          `[Guard:JwtAuthGuard] Rejected 401 - missing or malformed Bearer header (requestId=${request.requestId ?? 'n/a'})`,
        );
      }
      throw new UnauthorizedException('Authentication token is required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      if (isInstrumented) {
        this.logger.warn(
          `[Guard:JwtAuthGuard] Rejected 401 - empty Bearer token (requestId=${request.requestId ?? 'n/a'})`,
        );
      }
      throw new UnauthorizedException('Authentication token is required');
    }

    let payload: JwtTokenPayload;
    try {
      const secret = this.configService.get<string>(
        'JWT_SECRET',
        'fixflow-dev-secret-change-in-production',
      );
      payload = await this.jwtService.verifyAsync<JwtTokenPayload>(token, { secret });
    } catch {
      if (isInstrumented) {
        this.logger.warn(
          `[Guard:JwtAuthGuard] Rejected 401 - invalid or expired JWT (requestId=${request.requestId ?? 'n/a'})`,
        );
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const user = await this.store.findUserById(payload.sub);
    if (!user) {
      if (isInstrumented) {
        this.logger.warn(
          `[Guard:JwtAuthGuard] Rejected 401 - user not found for token subject (requestId=${request.requestId ?? 'n/a'})`,
        );
      }
      throw new UnauthorizedException('Invalid authentication token');
    }

    const authenticatedUser: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
    request.user = authenticatedUser;

    if (isInstrumented) {
      this.logger.log(
        `[Guard:JwtAuthGuard] Passed userId=${user.id} role=${user.role} (requestId=${request.requestId ?? 'n/a'})`,
      );
    }

    return true;
  }
}
