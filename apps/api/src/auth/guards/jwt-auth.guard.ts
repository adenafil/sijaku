import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface BetterAuthSession {
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    role?: string | null;
    banned?: boolean | null;
  };
  session: {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
  };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();

    // Try to get session from request (set by Better Auth middleware)
    const session = (request as any).session as BetterAuthSession | undefined;

    if (!session || !session.user) {
      // Also check for Authorization header (Bearer token)
      const authHeader = request.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        // Token will be validated by Better Auth handler
        // If we reach here without session, token is invalid
        throw new UnauthorizedException('Invalid or expired token');
      }

      throw new UnauthorizedException('Authentication required');
    }

    // Attach user to request for @CurrentUser decorator
    request.user = session.user;

    return true;
  }
}
