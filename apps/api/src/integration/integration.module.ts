import { Module } from '@nestjs/common';
import { ActivityLogModule } from '../common/activity-log.module';
import { SettingsModule } from '../settings/settings.module';
import { IntegrationSettingsController, IntegrationPublicController } from './integration.controller';
import { IntegrationApiKeyGuard } from './integration-api-key.guard';
import { IntegrationService } from './integration.service';

@Module({
  imports: [SettingsModule, ActivityLogModule],
  controllers: [IntegrationSettingsController, IntegrationPublicController],
  providers: [IntegrationService, IntegrationApiKeyGuard],
  exports: [IntegrationService],
})
export class IntegrationModule {}

