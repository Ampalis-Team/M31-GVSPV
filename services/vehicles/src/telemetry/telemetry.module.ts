import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from '../vehicles/vehicle.entity';
import { Measure } from './measure.entity';
import { TelemetryConsumer } from './telemetry.consumer';
import { TelemetryService } from './telemetry.service';

@Module({
  imports: [TypeOrmModule.forFeature([Vehicle, Measure])],
  providers: [TelemetryConsumer, TelemetryService],
})
export class TelemetryModule {}
