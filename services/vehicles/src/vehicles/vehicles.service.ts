import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { Vehicle } from './vehicle.entity';
import { CatalogService } from './catalog.service';
import { IdentityService } from './identity.service';

// PostgreSQL error code for a duplicate value in a unique column.
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly catalog: CatalogService,
    private readonly identity: IdentityService,
  ) {}

  async create(dto: CreateVehicleDto, authorization: string): Promise<Vehicle> {
    await this.catalog.checkTrim(dto.trimId, authorization);
    try {
      return await this.vehicles.save(this.vehicles.create(dto));
    } catch (error) {
      // The database refuses a duplicate even when two requests arrive together,
      // which a search before saving would miss.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      )
        throw new ConflictException('VIN already registered');
      throw error;
    }
  }

  async assignDealer(
    vin: string,
    dealerId: string,
    authorization: string,
  ): Promise<Vehicle> {
    const vehicle = await this.vehicles.findOneBy({ vin });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    await this.identity.checkDealer(dealerId, authorization);
    vehicle.dealerId = dealerId;
    return this.vehicles.save(vehicle);
  }
}
