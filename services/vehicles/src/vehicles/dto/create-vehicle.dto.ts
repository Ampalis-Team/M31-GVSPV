import { IsISO8601, IsUUID, Matches } from 'class-validator';

export class CreateVehicleDto {
  // A VIN never contains I, O and Q, which look like 1 and 0 (ISO 3779).
  @Matches(/^[A-HJ-NPR-Z0-9]{17}$/, {
    message: 'vin must be 17 uppercase letters or digits, without I, O and Q',
  })
  vin: string;

  @IsUUID()
  trimId: string;

  // IsISO8601 checks that the day exists, but it also accepts a time or a year alone.
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'productionDate must have the format YYYY-MM-DD',
  })
  productionDate: string;
}
