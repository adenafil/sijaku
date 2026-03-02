import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { OptimizationService } from './optimization.service';
import { OptimizationController } from './optimization.controller';
import { OptimizationGateway } from './gateway/optimization.gateway';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'optimization',
    }),
  ],
  controllers: [OptimizationController],
  providers: [OptimizationService, OptimizationGateway],
  exports: [OptimizationService, OptimizationGateway],
})
export class OptimizationModule {}
