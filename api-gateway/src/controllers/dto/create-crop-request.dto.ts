import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class CreateCropRequestDto {
  @ApiProperty({ description: 'Nome da cultura agrícola', minLength: 2, example: 'Soja' })
  @IsString()
  @MinLength(2)
  name!: string;
}
