import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from '../vehicles/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { Measure } from './measure.entity';
import { TelemetryConsumer } from './telemetry.consumer';
import { TelemetryController } from './telemetry.controller';
import { TelemetryService } from './telemetry.service';

@Module({
  imports: [TypeOrmModule.forFeature([Vehicle, Measure]), VehiclesModule],
  controllers: [TelemetryController],
  providers: [TelemetryConsumer, TelemetryService],
})
export class TelemetryModule {}
