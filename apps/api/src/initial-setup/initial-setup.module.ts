import { Module } from '@nestjs/common';
import { InitialSetupController } from './initial-setup.controller';
import { InitialSetupService } from './initial-setup.service';

@Module({
  controllers: [InitialSetupController],
  providers: [InitialSetupService],
})
export class InitialSetupModule {}
