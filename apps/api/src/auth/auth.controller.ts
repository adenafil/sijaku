import { All, Controller, Req, Res, OnModuleInit } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from './decorators/public.decorator';
import { initAuth, auth } from './auth';
import getRawBody from 'raw-body';

@Controller('api/auth')
@Public()
export class AuthController implements OnModuleInit {
  private isInitialized = false;

  async onModuleInit() {
    await initAuth();
    this.isInitialized = true;
    console.log('Better Auth initialized successfully');
  }

  @All('*')
  async handleAuth(@Req() req: Request, @Res() res: Response) {
    if (!this.isInitialized) {
      return res.status(503).json({
        error: 'Service Unavailable',
        message: 'Authentication service is initializing',
      });
    }

    // Construct full URL
    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:3000';
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;

    // Read raw body from request
    let rawBody: Buffer | undefined;
    try {
      rawBody = await getRawBody(req);
    } catch (e) {
      rawBody = undefined;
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

    if (!headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
    if (!headers.has('origin')) {
      headers.set('origin', `${protocol}://${host}`);
    }

    try {
      // Create Fetch API Request
      // Note: GET/HEAD requests cannot have a body in Fetch API
      const requestInit: RequestInit = {
        method: req.method,
        headers: headers,
      };

      // Only add body for methods that support it
      if (!['GET', 'HEAD'].includes(req.method)) {
        requestInit.body = rawBody?.toString();
      }

      const fetchReq = new Request(fullUrl, requestInit);

      // Call Better Auth handler
      const response = await auth.handler(fetchReq);

      // Set status
      res.status(response.status);

      // Copy headers
      response.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });

      // Send body
      const responseBody = await response.text();
      res.send(responseBody);
    } catch (error: any) {
      console.error('Auth error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Authentication failed',
      });
    }
  }
}
