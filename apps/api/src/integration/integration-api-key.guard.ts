import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { IntegrationService } from './integration.service';

@Injectable()
export class IntegrationApiKeyGuard implements CanActivate {
  constructor(private readonly integrationService: IntegrationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const headerValue = request.headers['x-api-key'];
    const apiKey = Array.isArray(headerValue) ? headerValue[0] : headerValue;

    if (!apiKey) {
      throw new UnauthorizedException('X-API-Key header is required');
    }

    await this.integrationService.validateIntegrationApiKey(apiKey);
    return true;
  }
}

