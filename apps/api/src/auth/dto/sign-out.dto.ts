import { ApiProperty } from '@nestjs/swagger';

export class SignOutResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Signed out successfully',
  })
  message: string;
}
