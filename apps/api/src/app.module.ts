import { Module, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { AuthMiddleware } from './auth/middleware/auth.middleware';
import { BodyParserMiddleware } from './common/middleware/body-parser.middleware';
import { ActivityLogMiddleware } from './common/middleware/activity-log.middleware';
import { ActivityLogModule } from './common/activity-log.module';
import { ProgramStudiModule } from './program-studi/program-studi.module';
import { LecturersModule } from './lecturers/lecturers.module';
import { CoursesModule } from './courses/courses.module';
import { RoomsModule } from './rooms/rooms.module';
import { ScheduleModule } from './schedule/schedule.module';
import { OptimizationModule } from './optimization/optimization.module';
import { ImportModule } from './import/import.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { MonitorModule } from './monitor/monitor.module';
import { SettingsModule } from './settings/settings.module';
import { HealthModule } from './health/health.module';
import { IntegrationModule } from './integration/integration.module';
import { UsersModule } from './users/users.module';
import { InitialSetupModule } from './initial-setup/initial-setup.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
      },
    }),
    AuthModule,
    ActivityLogModule,
    ProgramStudiModule,
    LecturersModule,
    CoursesModule,
    RoomsModule,
    ScheduleModule,
    OptimizationModule,
    ImportModule,
    DashboardModule,
    MonitorModule,
    SettingsModule,
    HealthModule,
    IntegrationModule,
    UsersModule,
    InitialSetupModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    // Apply body parser middleware first (skips /api/auth routes)
    consumer
      .apply(BodyParserMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });

    // Then apply auth middleware
    consumer
      .apply(AuthMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });

    // Finally apply activity logging middleware for successful mutations
    consumer
      .apply(ActivityLogMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
