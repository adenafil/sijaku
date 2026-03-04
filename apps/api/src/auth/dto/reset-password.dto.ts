import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'New password to set (min 8 characters)',
    example: 'newpassword123',
    minLength: 8,
  })
  newPassword: string;

  @ApiProperty({
    description: 'Reset token from email link',
    example: 'token_from_email_link',
  })
  token: string;
}

export class ResetPasswordResponseDto {
  @ApiProperty({
    description: 'Success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Message confirming password reset',
    example: 'Password reset successfully',
  })
  message: string;
}
