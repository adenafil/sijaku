import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { ScheduleService } from './schedule.service';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
  ScheduleFiltersDto,
  ValidateScheduleWithWorkerDto,
} from './dto/schedule.dto';
import type { Request } from 'express';

@ApiTags('Schedules')
@Controller('schedules')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get()
  @ApiOperation({ summary: 'Get all schedule entries with optional filters' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  findAll(@Query() filters?: ScheduleFiltersDto) {
    return this.scheduleService.findAll(filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get schedule entry by ID' })
  @ApiParam({ name: 'id', description: 'Schedule entry ID' })
  @ApiResponse({ status: 200, description: 'Schedule entry found' })
  @ApiResponse({ status: 404, description: 'Schedule entry not found' })
  findOne(@Param('id') id: string) {
    return this.scheduleService.findOne(id);
  }

  @Get('course/:courseId')
  @ApiOperation({ summary: 'Get schedules by course ID' })
  @ApiParam({ name: 'courseId', description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findByCourse(@Param('courseId') courseId: string) {
    return this.scheduleService.findByCourse(courseId);
  }

  @Get('lecturer/:lecturerId')
  @ApiOperation({ summary: 'Get schedules by lecturer ID' })
  @ApiParam({ name: 'lecturerId', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  findByLecturer(@Param('lecturerId') lecturerId: string) {
    return this.scheduleService.findByLecturer(lecturerId);
  }

  @Get('room/:roomId')
  @ApiOperation({ summary: 'Get schedules by room ID' })
  @ApiParam({ name: 'roomId', description: 'Room ID' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  findByRoom(@Param('roomId') roomId: string) {
    return this.scheduleService.findByRoom(roomId);
  }

  @Post()
  @ApiOperation({ summary: 'Create new schedule entry' })
  @ApiResponse({
    status: 201,
    description: 'Schedule entry created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({
    status: 404,
    description: 'Course, lecturer, or room not found',
  })
  @ApiResponse({ status: 409, description: 'Schedule conflicts detected' })
  create(@Req() req: Request, @Body() createScheduleDto: CreateScheduleDto) {
    return this.scheduleService.create(createScheduleDto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update schedule entry' })
  @ApiParam({ name: 'id', description: 'Schedule entry ID' })
  @ApiResponse({
    status: 200,
    description: 'Schedule entry updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Schedule entry not found' })
  @ApiResponse({ status: 409, description: 'Schedule conflicts detected' })
  update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() updateScheduleDto: UpdateScheduleDto,
  ) {
    return this.scheduleService.update(id, updateScheduleDto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete schedule entry' })
  @ApiParam({ name: 'id', description: 'Schedule entry ID' })
  @ApiResponse({
    status: 204,
    description: 'Schedule entry deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Schedule entry not found' })
  async remove(@Req() req: Request, @Param('id') id: string) {
    await this.scheduleService.remove(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Post('validate-with-worker')
  @ApiOperation({ summary: 'Validate schedule draft using worker constraints' })
  @ApiResponse({
    status: 200,
    description: 'Full hard/soft validation result',
  })
  validateWithWorker(@Body() dto: ValidateScheduleWithWorkerDto) {
    return this.scheduleService.validateWithWorker(dto);
  }

  @Post('bulk-save-with-worker')
  @ApiOperation({
    summary:
      'Persist draft schedule changes after worker re-validation (server final guard)',
  })
  @ApiResponse({
    status: 200,
    description: 'Draft changes saved and schedule refreshed',
  })
  @ApiResponse({
    status: 409,
    description: 'Hard constraint violations detected during final guard',
  })
  bulkSaveWithWorker(@Req() req: Request, @Body() dto: ValidateScheduleWithWorkerDto) {
    return this.scheduleService.bulkSaveWithWorker(dto, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Post('bulk-create')
  @ApiOperation({
    summary: 'Bulk create schedule entries (for optimization results)',
  })
  @ApiResponse({
    status: 201,
    description: 'Schedule entries created successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Course, lecturer, or room not found',
  })
  bulkCreate(@Body() entries: CreateScheduleDto[]) {
    return this.scheduleService.bulkCreate(entries);
  }

  @Delete('optimized/clear')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiQuery({
    name: 'optimizationId',
    required: false,
    description: 'Clear only schedules from specific optimization',
  })
  @ApiOperation({ summary: 'Clear all optimized schedules' })
  @ApiResponse({ status: 204, description: 'Optimized schedules cleared' })
  async clearOptimized(@Req() req: Request, @Query('optimizationId') optimizationId?: string) {
    await this.scheduleService.clearOptimizedSchedules(optimizationId, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }
}
