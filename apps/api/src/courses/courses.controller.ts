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
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CoursesService } from './courses.service';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  ReplaceCourseLecturersDto,
  AssignRoomDto,
  GetCoursesQueryDto,
  BulkDeleteDto,
} from './dto/course.dto';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all courses with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of courses' })
  findAll(@Query() query: GetCoursesQueryDto) {
    return this.coursesService.findAll(query);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export all courses to Excel' })
  @ApiResponse({
    status: 200,
    description: 'Excel file generated successfully',
  })
  async exportCourses(@Res() res: Response) {
    const buffer = await this.coursesService.exportToExcel();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="courses_backup_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get course by ID' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'Course found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOne(@Param('id') id: string) {
    return this.coursesService.findOne(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get course(s) by code' })
  @ApiParam({ name: 'code', description: 'Course code' })
  @ApiQuery({ name: 'kelas', required: false, description: 'Filter by class' })
  @ApiResponse({ status: 200, description: 'Course(s) found' })
  findByCode(@Param('code') code: string, @Query('kelas') kelas?: string) {
    return this.coursesService.findByCode(code, kelas);
  }

  @Post()
  @ApiOperation({ summary: 'Create new course' })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 409, description: 'Course already exists' })
  create(@Body() createCourseDto: CreateCourseDto) {
    return this.coursesService.create(createCourseDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'Course updated successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  update(@Param('id') id: string, @Body() updateCourseDto: UpdateCourseDto) {
    return this.coursesService.update(id, updateCourseDto);
  }

  @Put(':id/lecturers')
  @ApiOperation({ summary: 'Replace lecturers assigned to a course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'Course lecturers replaced successfully' })
  @ApiResponse({ status: 400, description: 'Invalid lecturer list' })
  @ApiResponse({ status: 404, description: 'Course or lecturer not found' })
  replaceLecturers(
    @Param('id') id: string,
    @Body() data: ReplaceCourseLecturersDto,
  ) {
    return this.coursesService.replaceLecturers(id, data);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 204, description: 'Course deleted successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async remove(@Param('id') id: string) {
    await this.coursesService.remove(id);
  }

  @Post('bulk-delete')
  @ApiOperation({ summary: 'Bulk delete courses' })
  @ApiResponse({
    status: 200,
    description: 'Bulk delete completed',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number', example: 2 },
      },
    },
  })
  bulkDelete(@Body() dto: BulkDeleteDto) {
    return this.coursesService.bulkDelete(dto.ids);
  }

  @Post(':id/lecturers')
  @ApiOperation({ summary: 'Assign lecturer to course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 201, description: 'Lecturer assigned successfully' })
  @ApiResponse({ status: 404, description: 'Course or lecturer not found' })
  @ApiResponse({ status: 409, description: 'Lecturer already assigned' })
  assignLecturer(@Param('id') id: string, @Body() data: AssignLecturerDto) {
    return this.coursesService.assignLecturer(id, data);
  }

  @Delete(':id/lecturers/:lecturerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove lecturer from course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiParam({ name: 'lecturerId', description: 'Lecturer ID' })
  @ApiResponse({ status: 204, description: 'Lecturer removed successfully' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  async removeLecturer(
    @Param('id') id: string,
    @Param('lecturerId') lecturerId: string,
  ) {
    await this.coursesService.removeLecturer(id, lecturerId);
  }

  @Post(':id/rooms')
  @ApiOperation({ summary: 'Assign room to course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 201, description: 'Room assigned successfully' })
  @ApiResponse({ status: 404, description: 'Course or room not found' })
  @ApiResponse({ status: 409, description: 'Room already assigned' })
  assignRoom(@Param('id') id: string, @Body() data: AssignRoomDto) {
    return this.coursesService.assignRoom(id, data);
  }

  @Delete(':id/rooms/:roomId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove room from course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiParam({ name: 'roomId', description: 'Room ID' })
  @ApiResponse({ status: 204, description: 'Room removed successfully' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  async removeRoom(@Param('id') id: string, @Param('roomId') roomId: string) {
    await this.coursesService.removeRoom(id, roomId);
  }

  @Get(':id/schedules')
  @ApiOperation({ summary: 'Get schedule entries for course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  getSchedules(@Param('id') id: string) {
    return this.coursesService.getSchedules(id);
  }
}
