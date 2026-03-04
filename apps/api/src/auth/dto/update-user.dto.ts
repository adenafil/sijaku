import { ApiProperty } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiProperty({
    description: 'User name to update',
    example: 'John Doe Updated',
    required: false,
  })
  name?: string;

  @ApiProperty({
    description: 'User image URL to update',
    example: 'https://example.com/new-avatar.png',
    required: false,
  })
  image?: string;
}

export class UpdateUserResponseDto {
  @ApiProperty({
    description: 'Updated user object',
    example: {
      id: 'user_123',
      email: 'user@example.com',
      name: 'John Doe Updated',
      emailVerified: false,
      image: 'https://example.com/new-avatar.png',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
    },
  })
  user: Record<string, any>;
}
