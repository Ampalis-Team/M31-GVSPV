import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
} from 'class-validator';
import { SIGNALS } from '../signals';

export class CreateTrimDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  features: string[];

  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(SIGNALS, { each: true })
  signals: string[];
}
