import { Module } from '@nestjs/common';
import { MonitorController } from './monitor.controller';
import { MonitorService } from './monitor.service';
import { MonitorGateway } from './gateway/monitor.gateway';

@Module({
  controllers: [MonitorController],
  providers: [MonitorService, MonitorGateway],
  exports: [MonitorService, MonitorGateway],
})
export class MonitorModule {}
