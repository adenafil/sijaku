import {
  Controller,
  Post,
  Get,
  UseInterceptors,
  UploadedFile,
  Body,
  Query,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ImportService } from './import.service';
import {
  ImportCoursesDto,
  ImportLecturersDto,
  ImportRoomsDto,
  ExportQueryDto,
} from './dto/import.dto';

@ApiTags('Import/Export')
@Controller('import')
export class ImportController {
  constructor(private readonly importService: ImportService) {}

  // ==================== IMPORT ENDPOINTS ====================

  @Post('courses')
  @ApiOperation({ summary: 'Import courses from Excel file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Excel file (.xlsx, .xls)',
        },
        overwrite: {
          type: 'boolean',
          description: 'Overwrite existing data',
          default: false,
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Import completed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file format or data' })
  @UseInterceptors(FileInterceptor('file'))
  async importCourses(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImportCoursesDto,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    if (!file.originalname.match(/\.(xlsx|xls)$/i)) {
      throw new BadRequestException(
        'File must be an Excel file (.xlsx or .xls)',
      );
    }

    const stats = await this.importService.importCourses(
      file.buffer,
      dto.overwrite,
    );

    return {
      success: stats.failed === 0,
      stats: {
        totalRows: stats.totalRows,
        imported: stats.imported,
        updated: stats.updated,
        failed: stats.failed,
        skipped: stats.skipped,
      },
      errors:
        stats.errors.length > 0
          ? stats.errors.slice(0, 50) // Limit to first 50 errors
          : undefined,
    };
  }

  @Post('lecturers')
  @ApiOperation({ summary: 'Import lecturers from Excel file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Excel file (.xlsx, .xls)',
        },
        overwrite: {
          type: 'boolean',
          description: 'Overwrite existing data',
          default: false,
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Import completed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file format or data' })
  @UseInterceptors(FileInterceptor('file'))
  async importLecturers(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImportLecturersDto,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    if (!file.originalname.match(/\.(xlsx|xls)$/i)) {
      throw new BadRequestException(
        'File must be an Excel file (.xlsx or .xls)',
      );
    }

    const stats = await this.importService.importLecturers(
      file.buffer,
      dto.overwrite,
    );

    return {
      success: stats.failed === 0,
      stats: {
        totalRows: stats.totalRows,
        imported: stats.imported,
        updated: stats.updated,
        failed: stats.failed,
        skipped: stats.skipped,
      },
      errors: stats.errors.length > 0 ? stats.errors.slice(0, 50) : undefined,
    };
  }

  @Post('rooms')
  @ApiOperation({ summary: 'Import rooms from Excel file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Excel file (.xlsx, .xls)',
        },
        overwrite: {
          type: 'boolean',
          description: 'Overwrite existing data',
          default: false,
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Import completed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file format or data' })
  @UseInterceptors(FileInterceptor('file'))
  async importRooms(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImportRoomsDto,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    if (!file.originalname.match(/\.(xlsx|xls)$/i)) {
      throw new BadRequestException(
        'File must be an Excel file (.xlsx or .xls)',
      );
    }

    const stats = await this.importService.importRooms(
      file.buffer,
      dto.overwrite,
    );

    return {
      success: stats.failed === 0,
      stats: {
        totalRows: stats.totalRows,
        imported: stats.imported,
        updated: stats.updated,
        failed: stats.failed,
        skipped: stats.skipped,
      },
      errors: stats.errors.length > 0 ? stats.errors.slice(0, 50) : undefined,
    };
  }

  // ==================== EXPORT ENDPOINTS ====================

  @Get('courses/export')
  @ApiOperation({ summary: 'Export courses to Excel file' })
  @ApiResponse({
    status: 200,
    description: 'Export file generated successfully',
  })
  async exportCourses(@Query() query: ExportQueryDto, @Res() res: Response) {
    const buffer = await this.importService.exportCourses(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="courses_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  @Get('lecturers/export')
  @ApiOperation({ summary: 'Export lecturers to Excel file' })
  @ApiResponse({
    status: 200,
    description: 'Export file generated successfully',
  })
  async exportLecturers(@Query() query: ExportQueryDto, @Res() res: Response) {
    const buffer = await this.importService.exportLecturers(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="lecturers_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  @Get('rooms/export')
  @ApiOperation({ summary: 'Export rooms to Excel file' })
  @ApiResponse({
    status: 200,
    description: 'Export file generated successfully',
  })
  async exportRooms(@Query() query: ExportQueryDto, @Res() res: Response) {
    const buffer = await this.importService.exportRooms(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rooms_${new Date().toISOString().split('T')[0]}.xlsx"`,
    );
    res.send(buffer);
  }

  // ==================== TEMPLATE ENDPOINTS ====================

  @Get('template/courses')
  @ApiOperation({ summary: 'Download courses import template' })
  @ApiResponse({
    status: 200,
    description: 'Template file generated successfully',
  })
  getCoursesTemplate(@Res() res: Response) {
    const buffer = this.importService.getCoursesTemplate();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="courses_template.xlsx"',
    );
    res.send(buffer);
  }

  @Get('template/lecturers')
  @ApiOperation({ summary: 'Download lecturers import template' })
  @ApiResponse({
    status: 200,
    description: 'Template file generated successfully',
  })
  getLecturersTemplate(@Res() res: Response) {
    const buffer = this.importService.getLecturersTemplate();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="lecturers_template.xlsx"',
    );
    res.send(buffer);
  }

  @Get('template/rooms')
  @ApiOperation({ summary: 'Download rooms import template' })
  @ApiResponse({
    status: 200,
    description: 'Template file generated successfully',
  })
  getRoomsTemplate(@Res() res: Response) {
    const buffer = this.importService.getRoomsTemplate();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="rooms_template.xlsx"',
    );
    res.send(buffer);
  }
}
