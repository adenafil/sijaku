/**
 * Data Retention Controller
 * 
 * API endpoints for managing data retention policies and cleanup operations.
 */

import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { DataRetentionService } from './data-retention.service';

@ApiTags('Data Retention')
@Controller('data-retention')
export class DataRetentionController {
  constructor(private readonly dataRetentionService: DataRetentionService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get data retention statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getStats() {
    const stats = await this.dataRetentionService.getStats();
    return {
      success: true,
      data: stats,
    };
  }

  @Post('cleanup')
  @ApiOperation({ summary: 'Run data retention cleanup' })
  @ApiQuery({ name: 'dryRun', required: false, type: Boolean, description: 'Preview what would be deleted without actually deleting' })
  @ApiResponse({ status: 200, description: 'Cleanup completed successfully' })
  @ApiResponse({ status: 409, description: 'Cleanup already in progress' })
  async runCleanup(@Query('dryRun') dryRun = 'false') {
    const isDryRun = dryRun === 'true';
    
    const result = await this.dataRetentionService.cleanup(isDryRun);
    
    return {
      success: true,
      dryRun: isDryRun,
      data: result,
    };
  }

  @Get('status')
  @ApiOperation({ summary: 'Check if cleanup is currently running' })
  async getStatus() {
    return {
      success: true,
      isRunning: this.dataRetentionService.getIsRunning(),
    };
  }
}
