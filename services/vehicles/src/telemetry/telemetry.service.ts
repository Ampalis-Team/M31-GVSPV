import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository } from 'typeorm';
import { Vehicle } from '../vehicles/vehicle.entity';
import { TelemetryDto } from './dto/telemetry.dto';
import { Measure } from './measure.entity';
import { ODOMETER, SIGNAL_CHECKS, SIGNAL_UNITS } from './signals';
import { CatalogService } from '../vehicles/catalog.service';
import { SignalDto, SignalStatus } from './dto/signal.dto';

// docs/contracts/events.md: telemetry older than 7 days is not updated.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const getStatus = (measure?: Measure): SignalStatus => {
  if (!measure) return 'unavailable';
  const age = Date.now() - measure.measuredAt.getTime();
  return age > MAX_AGE_MS ? 'outdated' : 'updated';
};

// Only the answer is converted: the database keeps the value as received.
const convert = (signal: string, value: number | boolean) => {
  const display = SIGNAL_UNITS.get(signal);
  if (!display || typeof value !== 'number') return value;
  // Two decimals: 150.2 / 100 would give 1.5019999999999998.
  return Math.round((value / display.divisor) * 100) / 100;
};

@Injectable()
export class TelemetryService {
  private readonly logger = new Logger(TelemetryService.name);

  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Measure) private readonly measures: Repository<Measure>,
    private readonly catalog: CatalogService,
  ) {}

  // Nobody waits for an answer: what is wrong is discarded with its reason in
  // the log.
  async save(text: string): Promise<void> {
    const telemetry = await this.parse(text);
    if (!telemetry) return this.discard('invalid format');
    const { vin, signals } = telemetry;

    for (const [signal, value] of Object.entries(signals)) {
      const isValid = SIGNAL_CHECKS.get(signal);
      if (!isValid) {
        // Only this signal is dropped, the others are still good.
        this.discard(`${vin}, unknown signal ${signal}`);
        delete signals[signal];
      } else if (!isValid(value))
        return this.discard(`${vin}, invalid value for ${signal}`);
    }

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

    // The distance never goes down: a lower value means that the data is wrong.
    const distance = newer.find(([signal]) => signal === ODOMETER)?.[1];
    const lastDistance = latest.get(ODOMETER)?.value;
    if (
      distance !== undefined &&
      lastDistance !== undefined &&
      distance < lastDistance
    )
      return this.discard(`${vin}, distance lower than the last one`);

    await this.measures.save(
      newer.map(([signal, value]) => ({
        vehicleId: vehicle.id,
        signal,
        value,
        measuredAt,
      })),
    );
  }

  async findLatest(
    id: string,
    email: string,
    authorization: string,
  ): Promise<SignalDto[]> {
    // The vehicle of someone else is "not found" too, so nobody learns that it
    // exists.
    const vehicle = await this.vehicles.findOneBy({ id, owner: { email } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    const trim = await this.catalog.getTrim(vehicle.trimId, authorization);
    const measures = await this.measures.findBy({ vehicleId: id });

    // The profile decides what is shown: a saved signal outside it stays hidden,
    // a signal without a measure is shown as null, never as zero.
    const result: SignalDto[] = [];
    for (const signal of trim.signals) {
      const measure = measures.find((m) => m.signal === signal);
      result.push({
        signal,
        value: measure ? convert(signal, measure.value) : null,
        unit: SIGNAL_UNITS.get(signal)?.unit ?? null,
        measuredAt: measure?.measuredAt ?? null,
        status: getStatus(measure),
      });
    }
    return result;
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
