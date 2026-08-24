import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import {
  CurrentUser,
  type CurrentUserType,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  ClaimInitialAdminDto,
  CompleteInitialSetupDto,
} from './dto/initial-setup.dto';
import { InitialSetupService } from './initial-setup.service';

@ApiTags('Initial Setup')
@Controller('initial-setup')
export class InitialSetupController {
  constructor(private readonly setupService: InitialSetupService) {}

  @Get('status')
  @Public()
  @ApiOperation({ summary: 'Get first-run setup status' })
  getStatus() {
    return this.setupService.getStatus();
  }

  @Post('claim-admin')
  @Public()
  @ApiOperation({ summary: 'Claim the first administrator account' })
  async claimAdmin(@Body() dto: ClaimInitialAdminDto, @Res() res: Response) {
    const result = await this.setupService.claimAdmin(dto);
    const cookies = result.headers.getSetCookie();
    if (cookies.length > 0) {
      res.setHeader('set-cookie', cookies);
    }
    return res.status(201).json({ user: result.user });
  }

  @Post('complete')
  @Roles('admin')
  @ApiOperation({ summary: 'Save initial academic data and finish setup' })
  complete(
    @Body() dto: CompleteInitialSetupDto,
    @CurrentUser() user: CurrentUserType,
  ) {
    return this.setupService.complete(dto, user);
  }
}
