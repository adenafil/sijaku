import { Module } from '@nestjs/common';
import { ProgramStudiService } from './program-studi.service';
import { ProgramStudiController } from './program-studi.controller';

@Module({
  controllers: [ProgramStudiController],
  providers: [ProgramStudiService],
  exports: [ProgramStudiService],
})
export class ProgramStudiModule {}
