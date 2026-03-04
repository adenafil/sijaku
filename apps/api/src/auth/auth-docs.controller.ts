import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SignUpDto, SignUpResponseDto } from './dto/sign-up.dto';
import { SignInDto, SignInResponseDto } from './dto/sign-in.dto';
import { SessionResponseDto, NoSessionResponseDto } from './dto/session.dto';
import { SignOutResponseDto } from './dto/sign-out.dto';
import {
  ChangePasswordDto,
  ChangePasswordResponseDto,
} from './dto/change-password.dto';
import {
  RequestPasswordResetDto,
  RequestPasswordResetResponseDto,
} from './dto/request-password-reset.dto';
import {
  ResetPasswordDto,
  ResetPasswordResponseDto,
} from './dto/reset-password.dto';
import { UpdateUserDto, UpdateUserResponseDto } from './dto/update-user.dto';
import { Public } from './decorators/public.decorator';

@ApiTags('Auth')
@Controller('api/auth')
@Public()
export class AuthDocsController {
  @Post('sign-up/email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Create a new user account with email and password. Returns user and session data.',
  })
  @ApiResponse({
    status: 200,
    description: 'User registered successfully',
    type: SignUpResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid input data',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflict - user already exists',
  })
  signUp(@Body() signUpDto: SignUpDto): SignUpResponseDto {
    return {} as SignUpResponseDto;
  }

  @Post('sign-in/email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in with email and password',
    description:
      'Authenticate user with email and password. Returns user and session data.',
  })
  @ApiResponse({
    status: 200,
    description: 'User signed in successfully',
    type: SignInResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid input data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid credentials',
  })
  signIn(@Body() signInDto: SignInDto): SignInResponseDto {
    return {} as SignInResponseDto;
  }

  @Get('get-session')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user session',
    description:
      'Retrieve the current user session from request headers/cookies.',
  })
  @ApiResponse({
    status: 200,
    description: 'Session retrieved successfully',
    type: SessionResponseDto,
  })
  @ApiResponse({
    status: 200,
    description: 'No active session',
    type: NoSessionResponseDto,
  })
  getSession(): SessionResponseDto | NoSessionResponseDto {
    return {} as SessionResponseDto;
  }

  @Post('sign-out')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sign out current user',
    description: 'Sign out the current user by invalidating the session.',
  })
  @ApiResponse({
    status: 200,
    description: 'Signed out successfully',
    type: SignOutResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - no active session',
  })
  signOut(): SignOutResponseDto {
    return {} as SignOutResponseDto;
  }

  @Post('update-user')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update user profile',
    description: 'Update the current user profile information.',
  })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully',
    type: UpdateUserResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid input data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - no active session',
  })
  updateUser(@Body() updateUserDto: UpdateUserDto): UpdateUserResponseDto {
    return {} as UpdateUserResponseDto;
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Change user password',
    description:
      'Change the current user password. Requires current password for verification.',
  })
  @ApiResponse({
    status: 200,
    description: 'Password changed successfully',
    type: ChangePasswordResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid input data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid current password',
  })
  changePassword(
    @Body() changePasswordDto: ChangePasswordDto,
  ): ChangePasswordResponseDto {
    return {} as ChangePasswordResponseDto;
  }

  @Post('request-password-reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request password reset',
    description:
      'Send a password reset email to the user with a reset token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent',
    type: RequestPasswordResetResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid email',
  })
  requestPasswordReset(
    @Body() requestPasswordResetDto: RequestPasswordResetDto,
  ): RequestPasswordResetResponseDto {
    return {} as RequestPasswordResetResponseDto;
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset password with token',
    description: 'Reset user password using the token from reset email.',
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset successfully',
    type: ResetPasswordResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid token or password',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or expired token',
  })
  resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
  ): ResetPasswordResponseDto {
    return {} as ResetPasswordResponseDto;
  }
}
