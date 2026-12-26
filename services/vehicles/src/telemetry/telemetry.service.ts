import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository } from 'typeorm';
import { Vehicle } from '../vehicles/vehicle.entity';
import { TelemetryDto } from './dto/telemetry.dto';
import { Measure } from './measure.entity';

@Injectable()
export class TelemetryService {
  private readonly logger = new Logger(TelemetryService.name);

  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Measure) private readonly measures: Repository<Measure>,
  ) {}

  // Nobody waits for an answer: what is wrong is discarded with its reason in
  // the log.
  async save(text: string): Promise<void> {
    const telemetry = await this.parse(text);
    if (!telemetry) return this.discard('invalid format');
    const { vin, signals } = telemetry;

    const vehicle = await this.vehicles.findOneBy({ vin });
    if (!vehicle) return this.discard(`${vin} is not registered`);

    const measuredAt = new Date(telemetry.measuredAt);
    const saved = await this.measures.findBy({ vehicleId: vehicle.id });
    const latest = new Map(saved.map((measure) => [measure.signal, measure]));

    // Events can arrive twice or late: only a newer measure replaces the saved one.
    const newer = Object.entries(signals).filter(([signal]) => {
      const last = latest.get(signal);
      return !last || last.measuredAt < measuredAt;
    });

    await this.measures.save(
      newer.map(([signal, value]) => ({
        vehicleId: vehicle.id,
        signal,
        value,
        measuredAt,
      })),
    );
  }

  private async parse(text: string): Promise<TelemetryDto | null> {
    try {
      const telemetry = plainToInstance(TelemetryDto, JSON.parse(text));
      return (await validate(telemetry)).length === 0 ? telemetry : null;
    } catch {
      return null;
    }
  }

  private discard(reason: string): void {
    this.logger.warn(`Telemetry discarded: ${reason}`);
  }
}
