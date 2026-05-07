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
import { RoomsService } from './rooms.service';
import {
  CreateRoomDto,
  UpdateRoomDto,
  BulkDeleteDto,
} from './dto/room.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Rooms')
@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all rooms with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of rooms' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.roomsService.findAll(query);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export all rooms to Excel' })
  @ApiResponse({
    status: 200,
    description: 'Excel file generated successfully',
  })
  async exportRooms(@Res() res: Response) {
    const buffer = await this.roomsService.exportToExcel();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rooms_backup_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  @Get('available')
  @ApiOperation({ summary: 'Get available/active rooms' })
  @ApiQuery({
    name: 'minCapacity',
    required: false,
    description: 'Minimum room capacity',
  })
  @ApiResponse({ status: 200, description: 'List of available rooms' })
  findAvailable(@Query('minCapacity') minCapacity?: string) {
    const capacity = minCapacity ? parseInt(minCapacity, 10) : undefined;
    return this.roomsService.findAvailable(capacity);
  }

  @Get('type/:type')
  @ApiOperation({ summary: 'Get rooms by type' })
  @ApiParam({
    name: 'type',
    description: 'Room type (THEORY or LAB_MULTIMEDIA)',
  })
  @ApiResponse({ status: 200, description: 'List of rooms by type' })
  findByType(@Param('type') type: string) {
    return this.roomsService.findByType(type);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get room by ID' })
  @ApiParam({ name: 'id', description: 'Room ID' })
  @ApiResponse({ status: 200, description: 'Room found' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  findOne(@Param('id') id: string) {
    return this.roomsService.findOne(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get room by code' })
  @ApiParam({ name: 'code', description: 'Room code' })
  @ApiResponse({ status: 200, description: 'Room found' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  findByCode(@Param('code') code: string) {
    return this.roomsService.findByCode(code);
  }

  @Post()
  @ApiOperation({ summary: 'Create new room' })
  @ApiResponse({ status: 201, description: 'Room created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 409, description: 'Room code already exists' })
  create(@Body() createRoomDto: CreateRoomDto) {
    return this.roomsService.create(createRoomDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update room' })
  @ApiParam({ name: 'id', description: 'Room ID' })
  @ApiResponse({ status: 200, description: 'Room updated successfully' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  update(@Param('id') id: string, @Body() updateRoomDto: UpdateRoomDto) {
    return this.roomsService.update(id, updateRoomDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete room' })
  @ApiParam({ name: 'id', description: 'Room ID' })
  @ApiResponse({ status: 204, description: 'Room deleted successfully' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  async remove(@Param('id') id: string) {
    await this.roomsService.remove(id);
  }

  @Post('bulk-delete')
  @ApiOperation({ summary: 'Bulk delete rooms' })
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
    return this.roomsService.bulkDelete(dto.ids);
  }

  @Post(':id/toggle-active')
  @ApiOperation({ summary: 'Toggle room active status' })
  @ApiParam({ name: 'id', description: 'Room ID' })
  @ApiResponse({ status: 200, description: 'Room status toggled' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  toggleActive(@Param('id') id: string) {
    return this.roomsService.toggleActive(id);
  }

  @Get(':id/schedules')
  @ApiOperation({ summary: 'Get schedule entries for room' })
  @ApiParam({ name: 'id', description: 'Room ID' })
  @ApiResponse({ status: 200, description: 'List of schedule entries' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  getSchedules(@Param('id') id: string) {
    return this.roomsService.getSchedules(id);
  }
}
