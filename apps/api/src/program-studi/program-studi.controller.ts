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
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ProgramStudiService } from './program-studi.service';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';

@ApiTags('Program Studi')
@Controller('program-studi')
export class ProgramStudiController {
  constructor(private readonly programStudiService: ProgramStudiService) {}

  @Get()
  @ApiOperation({ summary: 'Get all program studi' })
  @ApiResponse({ status: 200, description: 'List of all program studi' })
  findAll() {
    return this.programStudiService.findAll();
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
  @ApiOperation({ summary: 'Create new program studi' })
  @ApiResponse({
    status: 201,
    description: 'Program studi created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  create(@Body() createProgramStudiDto: CreateProgramStudiDto) {
    return this.programStudiService.create(createProgramStudiDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update program studi' })
  @ApiParam({ name: 'id', description: 'Program studi ID' })
  @ApiResponse({
    status: 200,
    description: 'Program studi updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Program studi not found' })
  update(
    @Param('id') id: string,
    @Body() updateProgramStudiDto: UpdateProgramStudiDto,
  ) {
    return this.programStudiService.update(id, updateProgramStudiDto);
  }

  @Delete(':id')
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
