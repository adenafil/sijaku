import { ApiProperty } from '@nestjs/swagger';

export class RequestPasswordResetDto {
  @ApiProperty({
    description: 'Email address of the user to send reset link',
    example: 'user@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'URL to redirect after password reset',
    example: 'https://app.example.com/reset-password',
    required: false,
  })
  redirectTo?: string;
}

export class RequestPasswordResetResponseDto {
  @ApiProperty({
    description: 'Success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Message confirming reset email sent',
    example: 'Password reset email sent',
  })
  message: string;
}
