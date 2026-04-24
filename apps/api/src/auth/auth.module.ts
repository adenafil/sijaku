import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthDocsController } from './auth-docs.controller';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ActivityLogModule } from '../common/activity-log.module';

@Module({
  imports: [ActivityLogModule],
  controllers: [AuthController, AuthDocsController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [],
})
export class AuthModule {}
