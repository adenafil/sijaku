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
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import type { Response } from 'express';
import { DayOfWeek } from '@sijaku/database';
import { LecturersService } from './lecturers.service';
import {
  CreateLecturerDto,
  UpdateLecturerDto,
  BulkDeleteDto,
} from './dto/lecturer.dto';
import {
  AddResearchDayDto,
  AddPreferredTimeDto,
} from './dto/lecturer-preferences.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Lecturers')
@Controller('lecturers')
export class LecturersController {
  constructor(private readonly lecturersService: LecturersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all lecturers with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of lecturers' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.lecturersService.findAll(query);
  }

  @Get('all')
  @ApiOperation({ summary: 'Get all lecturers without pagination (for dropdowns)' })
  @ApiResponse({ status: 200, description: 'List of all lecturers' })
  findAllNoPagination() {
    return this.lecturersService.findAllNoPagination();
  }

  @Get('export')
  @ApiOperation({ summary: 'Export all lecturers to Excel' })
  @ApiResponse({
    status: 200,
    description: 'Excel file generated successfully',
  })
  async exportLecturers(@Res() res: Response) {
    const buffer = await this.lecturersService.exportToExcel();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="lecturers_backup_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get lecturer by ID' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'Lecturer found' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  findOne(@Param('id') id: string) {
    return this.lecturersService.findOne(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get lecturer by code' })
  @ApiParam({ name: 'code', description: 'Lecturer code/NIP' })
  @ApiResponse({ status: 200, description: 'Lecturer found' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  findByCode(@Param('code') code: string) {
    return this.lecturersService.findByCode(code);
  }

  @Post()
  @ApiOperation({ summary: 'Create new lecturer' })
  @ApiResponse({ status: 201, description: 'Lecturer created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  create(@Body() createLecturerDto: CreateLecturerDto) {
    return this.lecturersService.create(createLecturerDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'Lecturer updated successfully' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  update(
    @Param('id') id: string,
    @Body() updateLecturerDto: UpdateLecturerDto,
  ) {
    return this.lecturersService.update(id, updateLecturerDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 204, description: 'Lecturer deleted successfully' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  async remove(@Param('id') id: string) {
    await this.lecturersService.remove(id);
  }

  @Post('bulk-delete')
  @ApiOperation({ summary: 'Bulk delete lecturers' })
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
    return this.lecturersService.bulkDelete(dto.ids);
  }

  @Get(':id/courses')
  @ApiOperation({ summary: 'Get courses taught by lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'List of courses' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  getCourses(@Param('id') id: string) {
    return this.lecturersService.getCourses(id);
  }

  // ====================
  // Research Days Endpoints
  // ====================

  @Get(':id/research-days')
  @ApiOperation({ summary: 'Get research days for lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'List of research days' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  getResearchDays(@Param('id') id: string) {
    return this.lecturersService.getResearchDays(id);
  }

  @Post(':id/research-days')
  @ApiOperation({ summary: 'Add research day for lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 201, description: 'Research day added successfully' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  @ApiResponse({ status: 409, description: 'Research day already exists' })
  addResearchDay(@Param('id') id: string, @Body() data: AddResearchDayDto) {
    return this.lecturersService.addResearchDay(id, data);
  }

  @Delete(':id/research-days/:day')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove research day from lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiParam({ name: 'day', description: 'Day of week (MONDAY, TUESDAY, etc.)' })
  @ApiResponse({
    status: 204,
    description: 'Research day removed successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Lecturer or research day not found',
  })
  async removeResearchDay(
    @Param('id') id: string,
    @Param('day') day: DayOfWeek,
  ) {
    await this.lecturersService.removeResearchDay(id, day);
  }

  // ====================
  // Preferred Times Endpoints
  // ====================

  @Get(':id/preferred-times')
  @ApiOperation({ summary: 'Get preferred teaching times for lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({ status: 200, description: 'List of preferred times' })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  getPreferredTimes(@Param('id') id: string) {
    return this.lecturersService.getPreferredTimes(id);
  }

  @Post(':id/preferred-times')
  @ApiOperation({ summary: 'Add preferred teaching time for lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiResponse({
    status: 201,
    description: 'Preferred time added successfully',
  })
  @ApiResponse({ status: 404, description: 'Lecturer not found' })
  @ApiResponse({ status: 400, description: 'Invalid time range' })
  addPreferredTime(@Param('id') id: string, @Body() data: AddPreferredTimeDto) {
    return this.lecturersService.addPreferredTime(id, data);
  }

  @Delete(':id/preferred-times/:preferredTimeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove preferred time from lecturer' })
  @ApiParam({ name: 'id', description: 'Lecturer ID' })
  @ApiParam({ name: 'preferredTimeId', description: 'Preferred Time ID' })
  @ApiResponse({
    status: 204,
    description: 'Preferred time removed successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Lecturer or preferred time not found',
  })
  async removePreferredTime(
    @Param('id') id: string,
    @Param('preferredTimeId') preferredTimeId: string,
  ) {
    await this.lecturersService.removePreferredTime(id, preferredTimeId);
  }
}
