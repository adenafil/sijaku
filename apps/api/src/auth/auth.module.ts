import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthDocsController } from './auth-docs.controller';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ActivityLogModule } from '../common/activity-log.module';
import { RolesGuard } from './guards/roles.guard';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [ActivityLogModule, SettingsModule],
  controllers: [AuthController, AuthDocsController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [],
})
export class AuthModule {}
