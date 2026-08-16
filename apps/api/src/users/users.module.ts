import { Module } from '@nestjs/common';
import { ActivityLogModule } from '../common/activity-log.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [ActivityLogModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
