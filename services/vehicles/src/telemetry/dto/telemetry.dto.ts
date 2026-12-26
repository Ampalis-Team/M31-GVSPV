import { IsISO8601, IsObject, IsString } from 'class-validator';

export class TelemetryDto {
  @IsString()
  vin: string;

  @IsISO8601({ strict: true })
  measuredAt: string;

  @IsObject()
  signals: Record<string, number | boolean>;
}
