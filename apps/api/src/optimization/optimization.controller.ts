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
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
  ApiExcludeController,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OptimizationService } from './optimization.service';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  OptimizationProgressDto,
  OptimizationResultDetailDto,
  PaginatedOptimizationResponseDto,
} from './dto/optimization.dto';
import { CreateTimetableShareDto } from './dto/timetable-share.dto';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Optimization')
@ApiBearerAuth()
@Controller('optimization')
export class OptimizationController {
  constructor(private readonly optimizationService: OptimizationService) {}

  @Get()
  @ApiOperation({ summary: 'Get all optimization results with pagination' })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of optimization results',
    type: PaginatedOptimizationResponseDto,
  })
  findAll(@Query() filters?: OptimizationFiltersDto) {
    return this.optimizationService.findAll(filters);
  }

  @Get('queue-status')
  @ApiOperation({ summary: 'Get optimization queue status' })
  @ApiResponse({ status: 200, description: 'Queue status and statistics' })
  getQueueStatus() {
    return this.optimizationService.getQueueStatus();
  }

  @Get('active-jobs')
  @ApiOperation({ summary: 'Get active optimization jobs' })
  @ApiResponse({ status: 200, description: 'List of active jobs' })
  getActiveJobs() {
    return this.optimizationService.getActiveJobs();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get optimization result by ID with history' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({
    status: 200,
    description: 'Optimization result with history data',
    type: OptimizationResultDetailDto,
  })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  findOne(@Param('id') id: string) {
    return this.optimizationService.getResultWithHistory(id);
  }

  @Post(':id/timetable/shares')
  async createTimetableShare(
    @Param('id') id: string,
    @Body() body: CreateTimetableShareDto,
    @Req() req: Request,
  ) {
    return this.optimizationService.createTimetableShare(
      id,
      req.user!.id,
      body,
    );
  }

  @Get(':id/timetable/shares')
  listTimetableShares(@Param('id') id: string) {
    return this.optimizationService.listTimetableShares(id);
  }

  @Put(':id/timetable/shares/:shareId/pdf')
  updateTimetableSharePdf(
    @Param('id') id: string,
    @Param('shareId') shareId: string,
  ) {
    return this.optimizationService.updateTimetableSharePdf(id, shareId);
  }

  @Post(':id/timetable/shares/:shareId/revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeTimetableShare(
    @Param('id') id: string,
    @Param('shareId') shareId: string,
  ) {
    await this.optimizationService.revokeTimetableShare(id, shareId);
  }

  @Delete(':id/timetable/shares/:shareId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTimetableShare(
    @Param('id') id: string,
    @Param('shareId') shareId: string,
  ) {
    await this.optimizationService.deleteTimetableShare(id, shareId);
  }

  @Get(':id/timetable/pdf')
  @ApiOperation({
    summary: 'Export timetable PDF for all classes in an optimization',
  })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 200, description: 'PDF file' })
  @ApiResponse({
    status: 404,
    description: 'Optimization result or schedules not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Optimization is not completed yet',
  })
  @ApiQuery({
    name: 'variant',
    enum: ['color', 'plain'],
    required: false,
    description: 'PDF card style variant',
  })
  @ApiQuery({
    name: 'basis',
    enum: ['class', 'lecturer', 'summary'],
    required: false,
    description: 'Timetable grouping basis',
  })
  async exportTimetablePdf(
    @Param('id') id: string,
    @Query('variant') variant: 'color' | 'plain' = 'color',
    @Query('basis') basis: 'class' | 'lecturer' | 'summary' = 'class',
    @Res() res: Response,
  ) {
    const normalizedBasis =
      basis === 'lecturer' || basis === 'summary' ? basis : 'class';
    const exportData = await this.optimizationService.exportTimetablePdf(id, {
      variant,
      basis: normalizedBasis,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exportData.filename}"`,
    );
    res.send(exportData.buffer);
  }

  @Get(':id/export')
  @ApiOperation({ summary: 'Export optimization result' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiQuery({
    name: 'format',
    enum: ['csv', 'json'],
    description: 'Export format',
    required: false,
  })
  @ApiResponse({ status: 200, description: 'Export file' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  async exportResult(
    @Param('id') id: string,
    @Query('format') format: 'csv' | 'json' = 'json',
    @Res() res: Response,
  ) {
    const exportData = await this.optimizationService.exportResults(
      [id],
      format,
    );

    res.setHeader('Content-Type', exportData.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exportData.filename}"`,
    );
    res.send(exportData.data);
  }

  @Post('export')
  @ApiOperation({ summary: 'Export multiple optimization results' })
  @ApiQuery({
    name: 'format',
    enum: ['csv', 'json'],
    description: 'Export format',
    required: false,
  })
  @ApiResponse({ status: 200, description: 'Export file' })
  async exportMultiple(
    @Body() ids: string[],
    @Query('format') format: 'csv' | 'json' = 'csv',
    @Res() res: Response,
  ) {
    const exportData = await this.optimizationService.exportResults(
      ids,
      format,
    );

    res.setHeader('Content-Type', exportData.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exportData.filename}"`,
    );
    res.send(exportData.data);
  }

  @Get(':id/progress')
  @ApiOperation({ summary: 'Get optimization progress' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({
    status: 200,
    description: 'Optimization progress',
    type: OptimizationProgressDto,
  })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  getProgress(@Param('id') id: string) {
    return this.optimizationService.getProgress(id);
  }

  @Post('run')
  @ApiOperation({ summary: 'Run new optimization' })
  @ApiResponse({
    status: 201,
    description: 'Optimization started successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async runOptimization(
    @Req() req: Request,
    @Body() runOptimizationDto: RunOptimizationDto,
  ) {
    // Get user from session
    const user = (req as any).user;
    const userId = user?.id;

    if (!userId) {
      return {
        error: 'User not authenticated',
        statusCode: 401,
      };
    }

    return this.optimizationService.runOptimization(userId, runOptimizationDto);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel running optimization' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 200, description: 'Optimization cancelled' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  cancelOptimization(@Req() req: Request, @Param('id') id: string) {
    return this.optimizationService.cancelOptimization(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Post(':id/retry')
  @ApiOperation({ summary: 'Retry failed optimization' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 200, description: 'Retry initiated' })
  @ApiResponse({ status: 400, description: 'Job not in failed state' })
  @ApiResponse({ status: 404, description: 'Job not found' })
  retryFailed(@Req() req: Request, @Param('id') id: string) {
    return this.optimizationService.retryFailed(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete optimization result' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 204, description: 'Optimization result deleted' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  async remove(@Req() req: Request, @Param('id') id: string) {
    await this.optimizationService.remove(id, {
      userId: req.session?.user?.id ?? null,
      actorName: req.session?.user?.name ?? null,
    });
  }
}

@ApiExcludeController()
@Controller('public/timetable')
export class PublicTimetableController {
  constructor(private readonly optimizationService: OptimizationService) {}

  @Public()
  @Get(':token')
  async view(@Param('token') token: string, @Res() res: Response) {
    const snapshot = await this.optimizationService.getPublicTimetable(token);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${snapshot.filename}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(snapshot.buffer);
  }
}
