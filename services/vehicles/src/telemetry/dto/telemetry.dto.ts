import { IsISO8601, IsObject, Matches } from 'class-validator';

export class TelemetryDto {
  @Matches(/^[A-HJ-NPR-Z0-9]{17}$/)
  vin: string;

  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/)
  measuredAt: string;

  @IsObject()
  signals: Record<string, number | boolean>;
}
