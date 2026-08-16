import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateManagedUserDto,
  ListUsersQueryDto,
  ResetManagedUserPasswordDto,
  UpdateManagedUserRoleDto,
  UpdateManagedUserStatusDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@Roles('admin')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(@Query() query: ListUsersQueryDto) {
    return this.usersService.list(query);
  }

  @Post()
  create(@Req() req: Request, @Body() dto: CreateManagedUserDto) {
    return this.usersService.create(dto, this.actor(req));
  }

  @Patch(':id/role')
  updateRole(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateManagedUserRoleDto,
  ) {
    return this.usersService.updateRole(id, dto.role, this.actor(req));
  }

  @Patch(':id/status')
  updateStatus(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateManagedUserStatusDto,
  ) {
    return this.usersService.updateStatus(
      id,
      dto.active,
      dto.reason,
      this.actor(req),
    );
  }

  @Post(':id/reset-password')
  resetPassword(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: ResetManagedUserPasswordDto,
  ) {
    return this.usersService.resetPassword(
      id,
      dto.newPassword,
      this.actor(req),
    );
  }

  private actor(req: Request) {
    const headers = new Headers();
    Object.entries(req.headers).forEach(([key, value]) => {
      if (typeof value === 'string') headers.set(key, value);
      if (Array.isArray(value))
        value.forEach((item) => headers.append(key, item));
    });
    return {
      id: req.user!.id,
      name: req.user!.name,
      headers,
    };
  }
}
