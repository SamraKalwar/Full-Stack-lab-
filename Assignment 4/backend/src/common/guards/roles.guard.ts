import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { INSTRUMENT_LIFECYCLE_KEY, ROLES_KEY } from '../constants/tokens';
import { Role } from '../enums/role.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger('Lifecycle');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const isInstrumented =
      this.reflector.getAllAndOverride<boolean>(INSTRUMENT_LIFECYCLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;

    if (isInstrumented) {
      this.logger.log(
        `[Guard:RolesGuard] Enter required=[${(requiredRoles ?? []).join(',')}] (requestId=${request.requestId ?? 'n/a'})`,
      );
    }

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (!requiredRoles.includes(user.role)) {
      if (isInstrumented) {
        this.logger.warn(
          `[Guard:RolesGuard] Rejected 403 - role=${user.role} not in [${requiredRoles.join(',')}] (requestId=${request.requestId ?? 'n/a'})`,
        );
      }
      throw new ForbiddenException('You do not have permission to perform this action');
    }

    if (isInstrumented) {
      this.logger.log(
        `[Guard:RolesGuard] Passed role=${user.role} (requestId=${request.requestId ?? 'n/a'})`,
      );
    }

    return true;
  }
}
