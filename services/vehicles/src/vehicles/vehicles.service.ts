import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadGatewayException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { OwnedVehicleDto } from './dto/owned-vehicle.dto';
import { Vehicle } from './vehicle.entity';
import { Owner } from '../owners/owner.entity';
import { CatalogService } from './catalog.service';
import { IdentityService } from './identity.service';
import { EventsService } from '../events/events.service';

// PostgreSQL error code for a duplicate value in a unique column.
const UNIQUE_VIOLATION = '23505';

// AMPGVSPV000000001 becomes *************0001.
const maskVin = (vin: string): string =>
  vin.slice(-4).padStart(vin.length, '*');

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Owner) private readonly owners: Repository<Owner>,
    private readonly catalog: CatalogService,
    private readonly identity: IdentityService,
    private readonly events: EventsService,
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

  // The same person can be a customer of several dealers: the email finds the
  // vehicles bought from each of them.
  async findOwned(
    email: string,
    authorization: string,
  ): Promise<OwnedVehicleDto[]> {
    const vehicles = await this.vehicles.find({
      where: { owner: { email } },
      order: { soldAt: 'DESC' },
    });
    const result: OwnedVehicleDto[] = [];
    for (const vehicle of vehicles) {
      const trim = await this.catalog.getTrim(vehicle.trimId, authorization);
      result.push({
        id: vehicle.id,
        vin: maskVin(vehicle.vin),
        model: trim.variant.model.name,
        variant: trim.variant.name,
        trim: trim.name,
      });
    }
    return result;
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
    await this.vehicles.manager.transaction(async (manager) => {
      const { affected } = await manager.update(
        Vehicle,
        { id: vehicle.id, dealerId, ownerId: IsNull() },
        sale,
      );
      if (!affected) throw new ConflictException('Vehicle already sold');
      // Published before the commit: if it fails, the sale is not saved either.
      await this.publishSale(vehicle, owner, sale.soldAt);
    });
    return Object.assign(vehicle, sale);
  }

  // Payload of vehicle.sold in docs/contracts/events.md.
  private async publishSale(
    vehicle: Vehicle,
    owner: Owner,
    soldAt: Date,
  ): Promise<void> {
    const { firstName, lastName, email, phone } = owner;
    try {
      await this.events.publish('vehicle.sold', soldAt, {
        vin: vehicle.vin,
        dealerId: vehicle.dealerId,
        owner: { firstName, lastName, email, phone },
      });
    } catch {
      throw new BadGatewayException(
        'Sale not registered: NATS is not available',
      );
    }
  }
}
