import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  GeneralSettingsDto,
  UpdateGeneralSettingsDto,
} from './dto/general-settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('general')
  @ApiOperation({ summary: 'Get general application settings' })
  @ApiResponse({
    status: 200,
    description: 'General settings loaded successfully',
    type: GeneralSettingsDto,
  })
  getGeneralSettings(): Promise<GeneralSettingsDto> {
    return this.settingsService.getGeneralSettings();
  }

  @Put('general')
  @ApiOperation({ summary: 'Update general application settings' })
  @ApiResponse({
    status: 200,
    description: 'General settings updated successfully',
    type: GeneralSettingsDto,
  })
  updateGeneralSettings(
    @Body() dto: UpdateGeneralSettingsDto,
  ): Promise<GeneralSettingsDto> {
    return this.settingsService.updateGeneralSettings(dto);
  }
}
