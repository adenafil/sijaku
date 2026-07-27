import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { OptimizationService } from './optimization.service';
import {
  OptimizationController,
  PublicTimetableController,
} from './optimization.controller';
import { OptimizationGateway } from './gateway/optimization.gateway';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    SettingsModule,
    BullModule.registerQueue({
      name: 'optimization',
    }),
  ],
  controllers: [OptimizationController, PublicTimetableController],
  providers: [OptimizationService, OptimizationGateway],
  exports: [OptimizationService, OptimizationGateway],
})
export class OptimizationModule {}
