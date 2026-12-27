import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';
import { trimAndLowercase } from './create-owner.dto';

export class FindOwnersDto {
  @Transform(trimAndLowercase)
  @IsEmail()
  email: string;
}
