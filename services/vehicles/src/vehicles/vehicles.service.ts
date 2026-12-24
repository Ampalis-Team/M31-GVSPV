import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { Vehicle } from './vehicle.entity';

// PostgreSQL error code for a duplicate value in a unique column.
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
  ) {}

  async create(dto: CreateVehicleDto): Promise<Vehicle> {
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
}
