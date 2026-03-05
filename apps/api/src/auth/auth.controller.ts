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

      // Set status
      res.status(response.status);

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
            res.json(JSON.parse(text));
          } else {
            res.end();
          }
        } else if (contentType.includes('text/')) {
          const text = await response.text();
          res.send(text);
        } else {
          const buffer = await response.arrayBuffer();
          res.send(Buffer.from(buffer));
        }
      } else {
        res.end();
      }
    } catch (error: any) {
      console.error('Auth error:', error);

      // Don't send JSON response if headers already sent
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal Server Error',
          message: error.message || 'Authentication failed',
        });
      }
    }
  }
}
