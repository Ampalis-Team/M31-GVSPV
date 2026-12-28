import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from './vehicle.entity';
import { Owner } from '../owners/owner.entity';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';
import { CatalogService } from './catalog.service';
import { IdentityService } from './identity.service';
import { EventsModule } from '../events/events.module';

@Module({
  imports: [TypeOrmModule.forFeature([Vehicle, Owner]), EventsModule],
  controllers: [VehiclesController],
  providers: [VehiclesService, CatalogService, IdentityService],
  exports: [CatalogService],
})
export class VehiclesModule {}
