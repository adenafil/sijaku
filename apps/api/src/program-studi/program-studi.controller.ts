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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { ProgramStudiService } from './program-studi.service';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserType } from '../auth/decorators/current-user.decorator';

@ApiTags('Program Studi')
@ApiBearerAuth()
@Controller('program-studi')
export class ProgramStudiController {
  constructor(private readonly programStudiService: ProgramStudiService) {}

  @Get()
  @ApiOperation({ summary: 'Get all program studi' })
  @ApiResponse({ status: 200, description: 'List of all program studi' })
  findAll() {
    return this.programStudiService.findAll();
  }

  @Get('management')
  @Roles('admin')
  @ApiOperation({ summary: 'Get program studi management data' })
  @ApiResponse({
    status: 200,
    description: 'Program studi list with global dependency counts',
  })
  findManagementList() {
    return this.programStudiService.findManagementList();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get program studi by ID' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({ status: 200, description: 'Program studi found' })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  findOne(@Param('id') id: string) {
    return this.programStudiService.findOne(id);
  }

  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'Create new program studi' })
  @ApiResponse({
    status: 201,
    description: 'Program studi created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  create(
    @CurrentUser() user: CurrentUserType,
    @Body() createProgramStudiDto: CreateProgramStudiDto,
  ) {
    return this.programStudiService.create(createProgramStudiDto, user.id);
  }

  @Put(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Update program studi' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({
    status: 200,
    description: 'Program studi updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  update(
    @CurrentUser() user: CurrentUserType,
    @Param('id') id: string,
    @Body() updateProgramStudiDto: UpdateProgramStudiDto,
  ) {
    return this.programStudiService.update(id, updateProgramStudiDto, user.id);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete program studi' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({
    status: 204,
    description: 'Program studi deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  async remove(@Param('id') id: string) {
    await this.programStudiService.remove(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get program studi by code' })
  @ApiParam({ name: 'code', description: 'Program studi code' })
  @ApiResponse({ status: 200, description: 'Program studi found' })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  findByCode(@Param('code') code: string) {
    return this.programStudiService.findByCode(code);
  }

  @Get(':id/courses')
  @ApiOperation({ summary: 'Get courses by program studi' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({ status: 200, description: 'List of courses' })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  getCourses(@Param('id') id: string) {
    return this.programStudiService.getCourses(id);
  }

  @Get(':id/lecturers')
  @ApiOperation({ summary: 'Get lecturers by program studi' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({ status: 200, description: 'List of lecturers' })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  getLecturers(@Param('id') id: string) {
    return this.programStudiService.getLecturers(id);
  }
}
