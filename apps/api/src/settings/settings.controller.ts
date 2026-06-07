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
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AcademicVersionDto,
  CreateAcademicVersionDto,
  GeneralSettingsDto,
  UpdateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
} from './dto/general-settings.dto';
import { SettingsService } from './settings.service';
import type { Request } from 'express';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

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

  @Put('optimization-preferences')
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
