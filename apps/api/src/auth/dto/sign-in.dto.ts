import { ApiProperty } from '@nestjs/swagger';

export class SignInDto {
  @ApiProperty({
    description: 'Email address of the user',
    example: 'user@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'Password for the user account',
    example: 'password123',
  })
  password: string;

  @ApiProperty({
    description:
      'Remember me flag - if false, session expires when browser closes',
    example: true,
    default: true,
    required: false,
  })
  rememberMe?: boolean;

  @ApiProperty({
    description: 'Optional callback URL after successful login',
    example: '/dashboard',
    required: false,
  })
  callbackURL?: string;
}

export class SignInResponseDto {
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
