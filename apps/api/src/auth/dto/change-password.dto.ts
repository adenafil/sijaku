import { ApiProperty } from '@nestjs/swagger';

export class ChangePasswordDto {
  @ApiProperty({
    description: 'Current password for verification',
    example: 'oldpassword123',
  })
  currentPassword: string;

  @ApiProperty({
    description: 'New password to set (min 8 characters)',
    example: 'newpassword123',
    minLength: 8,
  })
  newPassword: string;

  @ApiProperty({
    description: 'If true, invalidate all other active sessions',
    example: true,
    default: true,
    required: false,
  })
  revokeOtherSessions?: boolean;
}

export class ChangePasswordResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Password updated successfully',
  })
  message: string;
}
