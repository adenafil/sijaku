import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { auth } from '../auth';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: NextFunction) {
    try {
      // Get session from Better Auth
      const headers = new Headers();

      // Copy headers from Express request to Headers object
      Object.entries(req.headers).forEach(([key, value]) => {
        if (value !== undefined) {
          if (Array.isArray(value)) {
            value.forEach((v) => headers.append(key, v));
          } else {
            headers.set(key, value);
          }
        }
      });

      const session = await auth.api.getSession({
        headers,
      });

      if (session) {
        req.session = session as any;
      }
    } catch (error) {
      // Session not found or invalid, continue without session
    }

    next();
  }
}
