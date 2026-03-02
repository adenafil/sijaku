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
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { OptimizationService } from './optimization.service';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  ApplyOptimizationDto,
  OptimizationProgressDto,
} from './dto/optimization.dto';

@ApiTags('Optimization')
@ApiBearerAuth()
@Controller('optimization')
export class OptimizationController {
  constructor(private readonly optimizationService: OptimizationService) {}

  @Get()
  @ApiOperation({ summary: 'Get all optimization results' })
  @ApiResponse({ status: 200, description: 'List of optimization results' })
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
  @ApiOperation({ summary: 'Get optimization result by ID' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 200, description: 'Optimization result found' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  findOne(@Param('id') id: string) {
    return this.optimizationService.findOne(id);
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
  cancelOptimization(@Param('id') id: string) {
    return this.optimizationService.cancelOptimization(id);
  }

  @Post(':id/apply')
  @ApiOperation({ summary: 'Apply optimization result to schedule' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({
    status: 200,
    description: 'Optimization applied successfully',
  })
  @ApiResponse({ status: 400, description: 'Optimization not completed' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  applyToSchedule(
    @Param('id') id: string,
    @Body() applyOptimizationDto?: ApplyOptimizationDto,
  ) {
    return this.optimizationService.applyToSchedule(
      id,
      applyOptimizationDto || {},
    );
  }

  @Post(':id/retry')
  @ApiOperation({ summary: 'Retry failed optimization' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 200, description: 'Retry initiated' })
  @ApiResponse({ status: 400, description: 'Job not in failed state' })
  @ApiResponse({ status: 404, description: 'Job not found' })
  retryFailed(@Param('id') id: string) {
    return this.optimizationService.retryFailed(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete optimization result' })
  @ApiParam({ name: 'id', description: 'Optimization result ID' })
  @ApiResponse({ status: 204, description: 'Optimization result deleted' })
  @ApiResponse({ status: 404, description: 'Optimization result not found' })
  async remove(@Param('id') id: string) {
    await this.optimizationService.remove(id);
  }
}
