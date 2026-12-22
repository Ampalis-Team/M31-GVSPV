import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';

export class CreateVariantDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  engine: string;

  @IsString()
  @IsNotEmpty()
  fuelType: string;

  @IsInt()
  @IsPositive()
  powerKw: number;

  @IsString()
  @IsNotEmpty()
  emissionClass: string;

  @IsInt()
  @Min(1900)
  productionStartYear: number;

  @IsOptional()
  @IsInt()
  @Min(1900)
  productionEndYear?: number;

  @IsInt()
  @IsPositive()
  maintenanceIntervalMonths: number;

  @IsInt()
  @IsPositive()
  maintenanceIntervalKm: number;
}
