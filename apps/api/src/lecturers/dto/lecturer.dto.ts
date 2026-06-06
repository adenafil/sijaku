import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export {
  BulkDeleteDto,
} from '../../common/dto/bulk-delete.dto';

export class CreateLecturerDto {
  @ApiProperty({ description: 'Lecturer code/NIP', example: 'D001' })
  @IsString()
  code: string;

  @ApiProperty({ description: 'Lecturer full name', example: 'Dr. John Doe' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Program studi ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  prodiId: string;
}

export class UpdateLecturerDto {
  @ApiPropertyOptional({ description: 'Lecturer code/NIP', example: 'D001' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Lecturer full name',
    example: 'Dr. John Doe',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Program studi ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  prodiId?: string;
}
