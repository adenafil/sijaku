import { ApiProperty } from '@nestjs/swagger';

export class SessionResponseDto {
  @ApiProperty({
    description: 'User object containing user information',
    example: {
      id: 'user_123',
      email: 'user@example.com',
      name: 'John Doe',
      emailVerified: false,
      image: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  })
  user: Record<string, any>;

  @ApiProperty({
    description: 'Session object containing session information',
    example: {
      id: 'session_123',
      userId: 'user_123',
      token: 'session_token',
      expiresAt: '2024-01-08T00:00:00.000Z',
      ipAddress: '',
      userAgent: '',
    },
  })
  session: Record<string, any>;
}

export class NoSessionResponseDto {
  @ApiProperty({
    description: 'Null when no active session',
    example: null,
  })
  session: null;
}
