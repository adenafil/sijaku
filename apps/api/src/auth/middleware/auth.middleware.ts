import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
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

      const result = await auth.api.getSession({
        headers,
      });

      // Handle case where result might be a wrapped Response object
      let session = result;
      if (result && typeof result === 'object' && 'response' in result) {
        // If it's a wrapped response, try to parse it
        const fetchResponse = (result as any).response as globalThis.Response;
        if (fetchResponse && fetchResponse.body) {
          const text = await fetchResponse.text();
          if (text && text.trim() !== '') {
            session = JSON.parse(text);
          } else {
            session = null;
          }
        } else {
          session = null;
        }
      }

      if (session) {
        req.session = session;
      }
    } catch (error) {
      // Session not found or invalid, continue without session
      // console.debug('Auth middleware error:', error);
    }

    next();
  }
}
