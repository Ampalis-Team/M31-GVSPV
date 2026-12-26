import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class AcceptInvitationDto {
  @ApiProperty({ minLength: 8, example: 'at-least-8-characters' })
  @IsString()
  @MinLength(8)
  password: string;
}
