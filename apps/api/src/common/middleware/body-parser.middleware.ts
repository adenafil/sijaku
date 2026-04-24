import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import * as bodyParser from 'body-parser';

@Injectable()
export class BodyParserMiddleware implements NestMiddleware {
  private jsonParser = bodyParser.json();
  private urlencodedParser = bodyParser.urlencoded({ extended: true });

  use(req: Request, res: Response, next: NextFunction) {
    // Skip body parsing for Better Auth routes
    if (req.path.startsWith('/api/auth')) {
      return next();
    }

    // Apply body parsing for other routes
    this.jsonParser(req, res, () => {
      this.urlencodedParser(req, res, next);
    });
  }
}
