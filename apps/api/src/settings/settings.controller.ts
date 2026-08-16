import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AcademicVersionDto,
  CreateAcademicVersionDto,
  GeneralSettingsDto,
  UpdateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
  SecuritySettingsDto,
  UpdateSecuritySettingsDto,
  PublicRegistrationStatusDto,
} from './dto/general-settings.dto';
import { SettingsService } from './settings.service';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('public-registration')
  @Public()
  @ApiOperation({ summary: 'Get public account registration availability' })
  @ApiResponse({ status: 200, type: PublicRegistrationStatusDto })
  async getPublicRegistrationStatus(): Promise<PublicRegistrationStatusDto> {
    return {
      publicRegistrationEnabled:
        await this.settingsService.isPublicRegistrationEnabled(),
    };
  }

  @Get('general')
  @ApiOperation({ summary: 'Get current active academic version settings' })
  @ApiResponse({
    status: 200,
    description: 'General settings loaded successfully',
    type: GeneralSettingsDto,
  })
  getGeneralSettings(): Promise<GeneralSettingsDto> {
    return this.settingsService.getGeneralSettings();
  }

  @Get('security')
  @Roles('admin')
  @ApiOperation({ summary: 'Get account registration security settings' })
  @ApiResponse({ status: 200, type: SecuritySettingsDto })
  getSecuritySettings(): Promise<SecuritySettingsDto> {
    return this.settingsService.getSecuritySettings();
  }

  @Put('security')
  @Roles('admin')
  @ApiOperation({ summary: 'Update account registration security settings' })
  @ApiResponse({ status: 200, type: SecuritySettingsDto })
  updateSecuritySettings(
    @Req() req: Request,
    @Body() dto: UpdateSecuritySettingsDto,
  ): Promise<SecuritySettingsDto> {
    return this.settingsService.updateSecuritySettings(
      dto.publicRegistrationEnabled,
      {
        userId: req.session?.user?.id ?? null,
        actorName: req.session?.user?.name ?? null,
      },
    );
  }

  @Put('optimization-preferences')
  @Roles('admin')
  @ApiOperation({ summary: 'Update global optimization preset preferences' })
  @ApiResponse({
    status: 200,
    description: 'Optimization preferences updated successfully',
    type: GeneralSettingsDto,
  })
  updateOptimizationPreferences(
    @Req() req: Request,
    @Body() dto: UpdateOptimizationPreferencesDto,
  ): Promise<GeneralSettingsDto> {
    return this.settingsService.updateOptimizationPreferences(dto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Get('versions')
  @ApiOperation({ summary: 'List academic versions' })
  @ApiResponse({
    status: 200,
    description: 'Academic versions loaded successfully',
    type: AcademicVersionDto,
    isArray: true,
  })
  listAcademicVersions(): Promise<AcademicVersionDto[]> {
    return this.settingsService.listAcademicVersions();
  }

  @Post('versions')
  @Roles('admin')
  @ApiOperation({ summary: 'Create a new academic version' })
  @ApiResponse({
    status: 201,
    description: 'Academic version created successfully',
    type: AcademicVersionDto,
  })
  createAcademicVersion(
    @Req() req: Request,
    @Body() dto: CreateAcademicVersionDto,
  ): Promise<AcademicVersionDto> {
    return this.settingsService.createAcademicVersion(dto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Put('versions/:id')
  @Roles('admin')
  @ApiOperation({ summary: 'Update an academic version' })
  @ApiResponse({
    status: 200,
    description: 'Academic version updated successfully',
    type: AcademicVersionDto,
  })
  updateAcademicVersion(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateAcademicVersionDto,
  ): Promise<AcademicVersionDto> {
    return this.settingsService.updateAcademicVersion(id, dto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Put('versions/:id/activate')
  @Roles('admin')
  @ApiOperation({ summary: 'Activate an academic version' })
  @ApiResponse({
    status: 200,
    description: 'Academic version activated successfully',
    type: GeneralSettingsDto,
  })
  activateAcademicVersion(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<GeneralSettingsDto> {
    return this.settingsService.activateAcademicVersion(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Delete('versions/:id')
  @Roles('admin')
  @ApiOperation({ summary: 'Delete an inactive academic version' })
  @ApiResponse({
    status: 200,
    description: 'Academic version deleted successfully',
    type: AcademicVersionDto,
  })
  deleteAcademicVersion(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<AcademicVersionDto> {
    return this.settingsService.deleteAcademicVersion(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }
}
