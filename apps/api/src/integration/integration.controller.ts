import { Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  IntegrationScheduleItemDto,
  IntegrationSchedulesQueryDto,
  IntegrationSettingsDto,
  RegenerateIntegrationApiKeyResponseDto,
} from './dto/integration.dto';
import { IntegrationApiKeyGuard } from './integration-api-key.guard';
import { IntegrationService } from './integration.service';

@ApiTags('Integration Settings')
@ApiBearerAuth()
@Controller('integration/settings')
@Roles('admin')
export class IntegrationSettingsController {
  constructor(private readonly integrationService: IntegrationService) {}

  @Get()
  @ApiOperation({ summary: 'Get integration API key status and metadata' })
  @ApiResponse({
    status: 200,
    description: 'Integration settings loaded successfully',
    type: IntegrationSettingsDto,
  })
  getIntegrationSettings(): Promise<IntegrationSettingsDto> {
    return this.integrationService.getIntegrationSettings();
  }

  @Post('regenerate-key')
  @ApiOperation({ summary: 'Generate or regenerate the integration API key' })
  @ApiResponse({
    status: 201,
    description: 'Integration API key generated successfully',
    type: RegenerateIntegrationApiKeyResponseDto,
  })
  regenerateIntegrationApiKey(
    @Req() req: Request,
  ): Promise<RegenerateIntegrationApiKeyResponseDto> {
    return this.integrationService.regenerateIntegrationApiKey({
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }
}

@ApiTags('Integration API')
@ApiSecurity('integrationApiKey')
@ApiHeader({
  name: 'X-API-Key',
  description: 'One-time generated integration API key',
  required: true,
})
@Public()
@UseGuards(IntegrationApiKeyGuard)
@Controller('integration/v1')
export class IntegrationPublicController {
  constructor(private readonly integrationService: IntegrationService) {}

  @Get('schedules')
  @ApiOperation({
    summary:
      'Get flat schedule rows for a specific optimization or the latest completed optimization',
  })
  @ApiResponse({
    status: 200,
    description: 'Schedule rows returned successfully',
    type: IntegrationScheduleItemDto,
    isArray: true,
  })
  getSchedules(
    @Query() query: IntegrationSchedulesQueryDto,
  ): Promise<IntegrationScheduleItemDto[]> {
    return this.integrationService.getSchedules(
      query.optimizationId,
      query.day,
    );
  }
}
