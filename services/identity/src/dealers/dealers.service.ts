import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Organization } from '../users/organization.entity';
import { User } from '../users/user.entity';
import { CreateDealerDto } from './create-dealer.dto';

@Injectable()
export class DealersService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizations: Repository<Organization>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async create(dto: CreateDealerDto): Promise<Organization> {
    // adminEmail becomes the login of the dealer's first admin, so it cannot belong to another user.
    const adminEmail = dto.adminEmail.trim().toLowerCase();
    if (await this.users.existsBy({ email: adminEmail })) {
      throw new ConflictException('A user with this email already exists');
    }
    return this.organizations.save({
      type: 'dealer',
      name: dto.name,
      address: dto.address,
      phone: dto.phone,
      email: dto.email,
    });
  }

  async findOne(id: string): Promise<Organization> {
    const dealer = await this.organizations.findOneBy({ id, type: 'dealer' });
    if (!dealer) throw new NotFoundException('Dealer not found');
    return dealer;
  }
}
