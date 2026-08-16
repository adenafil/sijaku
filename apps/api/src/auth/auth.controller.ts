import {
  All,
  Controller,
  Logger,
  Req,
  Res,
  OnModuleInit,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ActivityType } from '@sijaku/database';
import { Public } from './decorators/public.decorator';
import { initAuth, auth } from './auth';
import { ActivityLogService } from '../common/activity-log.service';
import getRawBody from 'raw-body';
import { SettingsService } from '../settings/settings.service';

@Controller('api/auth')
@Public()
export class AuthController implements OnModuleInit {
  private isInitialized = false;
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly activityLogService: ActivityLogService,
    private readonly settingsService: SettingsService,
  ) {}

  async onModuleInit() {
    await initAuth();
    this.isInitialized = true;
    this.logger.log('Better Auth initialized successfully');
  }

  @All('*')
  async handleAuth(@Req() req: Request, @Res() res: Response) {
    if (!this.isInitialized) {
      return res.status(503).json({
        error: 'Service Unavailable',
        message: 'Authentication service is initializing',
      });
    }

    if (this.isEmailSignUp(req)) {
      const registrationEnabled =
        await this.settingsService.isPublicRegistrationEnabled();
      if (!registrationEnabled) {
        this.logger.warn(
          `Blocked public registration attempt from ${req.ip || 'unknown IP'}`,
        );
        return res.status(403).json({
          code: 'PUBLIC_REGISTRATION_DISABLED',
          message: 'Public account registration is disabled',
        });
      }
    }

    // Construct full URL
    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:3000';
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;

    try {
      // Read raw body from request
      let bodyBuffer: Buffer | undefined;
      if (!['GET', 'HEAD'].includes(req.method)) {
        try {
          bodyBuffer = await getRawBody(req);
        } catch {
          bodyBuffer = undefined;
        }
      }

      // Build headers
      const headers = new Headers();
      Object.entries(req.headers).forEach(([key, value]) => {
        if (value && typeof value === 'string') {
          headers.set(key.toLowerCase(), value);
        } else if (Array.isArray(value)) {
          value.forEach((v) => headers.append(key.toLowerCase(), v));
        }
      });

      // Set required headers
      headers.set('x-forwarded-host', host);
      headers.set('x-forwarded-proto', protocol);

      // Create Fetch API Request
      const requestInit: RequestInit = {
        method: req.method,
        headers: headers,
      };

      // Only add body for methods that support it and if body exists
      if (bodyBuffer && bodyBuffer.length > 0) {
        requestInit.body = bodyBuffer as unknown as BodyInit;
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }
      } else {
        // Remove content-type header if there's no body to prevent JSON parsing errors
        headers.delete('content-type');
      }

      const fetchReq = new Request(fullUrl, requestInit);

      // Call Better Auth handler
      const response = await auth.handler(fetchReq);
      const responseStatus = response.status;

      // Set status
      res.status(responseStatus);

      // Copy headers (except those that should not be set manually)
      response.headers.forEach((value, key) => {
        const lowerKey = key.toLowerCase();
        if (
          lowerKey !== 'content-encoding' &&
          lowerKey !== 'transfer-encoding'
        ) {
          res.setHeader(key, value);
        }
      });

      // Handle response body
      const contentType = response.headers.get('content-type') || '';

      if (response.body) {
        if (contentType.includes('application/json')) {
          // Safely parse JSON response
          const text = await response.text();
          if (text && text.trim() !== '') {
            const payload = JSON.parse(text);
            await this.logAuthActivity(req, responseStatus, payload);
            res.json(payload);
          } else {
            await this.logAuthActivity(req, responseStatus);
            res.end();
          }
        } else if (contentType.includes('text/')) {
          const text = await response.text();
          await this.logAuthActivity(req, responseStatus);
          res.send(text);
        } else {
          const buffer = await response.arrayBuffer();
          await this.logAuthActivity(req, responseStatus);
          res.send(Buffer.from(buffer));
        }
      } else {
        await this.logAuthActivity(req, responseStatus);
        res.end();
      }
    } catch (error: any) {
      this.logger.error(
        `Auth error: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );

      // Don't send JSON response if headers already sent
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal Server Error',
          message: error.message || 'Authentication failed',
        });
      }
    }
  }

  private async logAuthActivity(
    req: Request,
    responseStatus: number,
    payload?: Record<string, any>,
  ) {
    if (this.isSuccessfulSignIn(req, responseStatus)) {
      await this.writeAuthActivity(
        req,
        ActivityType.AUTH_LOGIN,
        'login',
        payload,
      );
      return;
    }

    if (this.isSuccessfulSignOut(req, responseStatus)) {
      await this.writeAuthActivity(
        req,
        ActivityType.AUTH_LOGOUT,
        'logout',
        payload,
      );
    }
  }

  private isSuccessfulSignIn(req: Request, responseStatus: number) {
    return (
      req.method.toUpperCase() === 'POST' &&
      req.originalUrl.includes('/sign-in/email') &&
      responseStatus >= 200 &&
      responseStatus < 300
    );
  }

  private isEmailSignUp(req: Request) {
    return (
      req.method.toUpperCase() === 'POST' &&
      req.originalUrl.includes('/sign-up/email')
    );
  }

  private isSuccessfulSignOut(req: Request, responseStatus: number) {
    return (
      req.method.toUpperCase() === 'POST' &&
      req.originalUrl.includes('/sign-out') &&
      responseStatus >= 200 &&
      responseStatus < 300
    );
  }

  private async writeAuthActivity(
    req: Request,
    type: ActivityType,
    action: 'login' | 'logout',
    payload?: Record<string, any>,
  ) {
    const payloadUser = payload?.user ?? payload?.data?.user ?? null;
    const sessionUser = req.session?.user ?? null;
    const user =
      action === 'login'
        ? (payloadUser ?? sessionUser)
        : (sessionUser ?? payloadUser);
    const userId = typeof user?.id === 'string' ? user.id : null;
    const actorName = typeof user?.name === 'string' ? user.name : null;
    const email = typeof user?.email === 'string' ? user.email : null;
    const label = actorName || email || 'User';
    const description =
      action === 'login'
        ? `Login berhasil: ${label}`
        : `Logout berhasil: ${label}`;

    try {
      await this.activityLogService.logActivity(userId, type, description, {
        entityType: 'auth',
        action,
        actorName,
        email,
      });
    } catch (error) {
      // Auth success must not fail because activity logging is unavailable.
      this.logger.warn(
        `Failed to write ${action} activity log: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
