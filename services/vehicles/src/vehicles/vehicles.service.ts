import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { Vehicle } from './vehicle.entity';
import { Owner } from '../owners/owner.entity';
import { CatalogService } from './catalog.service';
import { IdentityService } from './identity.service';

// PostgreSQL error code for a duplicate value in a unique column.
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Owner) private readonly owners: Repository<Owner>,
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
    // A sold vehicle stays with the dealer that sold it. The condition is in the
    // update because a sale can arrive while identity is answering.
    const { affected } = await this.vehicles.update(
      { id: vehicle.id, ownerId: IsNull() },
      { dealerId },
    );
    if (!affected) throw new ConflictException('Vehicle already sold');
    return Object.assign(vehicle, { dealerId });
  }

  async sell(vin: string, ownerId: string, dealerId: string): Promise<Vehicle> {
    const vehicle = await this.vehicles.findOneBy({ vin });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (vehicle.dealerId !== dealerId)
      throw new ForbiddenException('Vehicle not assigned to your dealer');
    const owner = await this.owners.findOneBy({ id: ownerId, dealerId });
    if (!owner)
      throw new BadRequestException(['ownerId is not an owner of your dealer']);

    const sale = { ownerId, soldAt: new Date() };
    // The conditions are checked again while writing: of two sales that arrive
    // together, only the first one finds the vehicle still unsold.
    const { affected } = await this.vehicles.update(
      { id: vehicle.id, dealerId, ownerId: IsNull() },
      sale,
    );
    if (!affected) throw new ConflictException('Vehicle already sold');
    return Object.assign(vehicle, sale);
  }
}
