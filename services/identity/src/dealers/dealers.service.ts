import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { EventsService } from '../events/events.service';
import { InvitationsService } from '../invitations/invitations.service';
import { Organization } from '../users/organization.entity';
import { User } from '../users/user.entity';
import { CreateDealerDto } from './create-dealer.dto';

@Injectable()
export class DealersService {
  private readonly logger = new Logger(DealersService.name);

  constructor(
    @InjectRepository(Organization)
    private readonly organizations: Repository<Organization>,
    private readonly dataSource: DataSource,
    private readonly invitations: InvitationsService,
    private readonly events: EventsService,
  ) {}

  async create(dto: CreateDealerDto): Promise<Organization> {
    const adminEmail = dto.adminEmail.trim().toLowerCase();
    try {
      // The dealer, its first admin and the invitation are saved together:
      // with an email already in use none of them is saved.
      const { dealer, invitation } = await this.dataSource.transaction(
        async (manager) => {
          if (await manager.existsBy(User, { email: adminEmail })) {
            throw new ConflictException(
              'A user with this email already exists',
            );
          }
          const dealer = await manager.save(Organization, {
            type: 'dealer',
            name: dto.name,
            address: dto.address,
            phone: dto.phone,
            email: dto.email,
          });
          // Pending account: no password until the admin accepts the invitation.
          const admin = await manager.save(User, {
            email: adminEmail,
            passwordHash: null,
            role: 'dealer_admin',
            organizationId: dealer.id,
          });
          const invitation = await this.invitations.create(manager, admin);

          // Published before the commit: if NATS refuses the event nothing is
          // saved and the request can be repeated.
          await this.events.publish('dealer.invited', {
            dealerId: dealer.id,
            dealerName: dealer.name,
            email: adminEmail,
            invitationUrl: invitation.url,
            expiresAt: invitation.expiresAt.toISOString(),
          });
          return { dealer, invitation };
        },
      );

      // PoC: notifications, which sends the email, is not in the first two
      // flows, so the link goes to the log.
      this.logger.log(
        `Simulated email to ${adminEmail}: accept the invitation to ${dealer.name} at ${invitation.url}`,
      );
      return dealer;
    } catch (error) {
      // Two requests with the same adminEmail at the same time: the unique
      // email of User refuses the second one.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException('A user with this email already exists');
      }
      throw error;
    }
  }

  async findOne(id: string): Promise<Organization> {
    const dealer = await this.organizations.findOneBy({ id, type: 'dealer' });
    if (!dealer) throw new NotFoundException('Dealer not found');
    return dealer;
  }
}
