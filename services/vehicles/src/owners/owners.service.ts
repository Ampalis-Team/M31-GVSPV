import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateOwnerDto } from './dto/create-owner.dto';
import { Owner } from './owner.entity';

// PostgreSQL error code for a duplicate value in a unique column.
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class OwnersService {
  constructor(
    @InjectRepository(Owner) private readonly owners: Repository<Owner>,
  ) {}

  async create(dto: CreateOwnerDto, dealerId: string): Promise<Owner> {
    const owner = this.owners.create(dto);
    owner.dealerId = dealerId;
    try {
      return await this.owners.save(owner);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      )
        throw new ConflictException('Owner already registered');
      throw error;
    }
  }

  // Only the owners of this dealer: another one may have the same customer.
  findByEmail(email: string, dealerId: string): Promise<Owner[]> {
    return this.owners.findBy({ email, dealerId });
  }
}
