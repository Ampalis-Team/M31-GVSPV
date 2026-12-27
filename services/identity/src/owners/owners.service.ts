import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { DataSource } from 'typeorm';
import { EventsService } from '../events/events.service';
import { InvitationsService } from '../invitations/invitations.service';
import { User } from '../users/user.entity';

// The fields of vehicle.sold that identity uses.
interface VehicleSold {
  vin: string;
  owner: { email: string };
}

@Injectable()
export class OwnersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OwnersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly events: EventsService,
    private readonly invitations: InvitationsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.events.consume<VehicleSold>(
      'identity-vehicle-sold',
      'vehicle.sold',
      (event) => this.onVehicleSold(event),
    );
  }

  private async onVehicleSold(event: VehicleSold): Promise<void> {
    if (!event?.vin || !isEmail(event.owner?.email)) {
      // Trying again would not fix it, so the event counts as handled.
      this.logger.error('Skipped a vehicle.sold without vin or owner email');
      return;
    }
    const email = event.owner.email.toLowerCase();

    const invitation = await this.dataSource.transaction(async (manager) => {
      // The owner bought another vehicle, or the event was delivered twice:
      // the account is there already and needs no new invitation.
      if (await manager.existsBy(User, { email })) return null;

      const owner = await manager.save(User, {
        email,
        passwordHash: null,
        role: 'owner',
        organizationId: null,
      });
      const invitation = await this.invitations.create(manager, owner);

      // Published before the commit: if it fails nothing is saved and
      // vehicle.sold is delivered again.
      await this.events.publish('owner.invited', {
        vin: event.vin,
        email,
        invitationUrl: invitation.url,
        expiresAt: invitation.expiresAt.toISOString(),
      });
      return invitation;
    });

    if (!invitation) {
      this.logger.log(`${email} already has an account: no new invitation`);
      return;
    }
    // PoC: the link goes to the log in place of the email, as for the dealers.
    this.logger.log(
      `Simulated email to ${email}: accept the invitation for the vehicle ${event.vin} at ${invitation.url}`,
    );
  }
}
