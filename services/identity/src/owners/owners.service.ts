import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { EventsService } from '../events/events.service';

// The fields of vehicle.sold that identity uses.
interface VehicleSold {
  vin: string;
  owner: { email: string };
}

@Injectable()
export class OwnersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OwnersService.name);

  constructor(private readonly events: EventsService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.events.consume<VehicleSold>(
      'identity-vehicle-sold',
      'vehicle.sold',
      (event) => this.onVehicleSold(event),
    );
  }

  private onVehicleSold(event: VehicleSold): Promise<void> {
    if (!event?.vin || !isEmail(event.owner?.email)) {
      // Trying again would not fix it, so the event counts as handled.
      this.logger.error('Skipped a vehicle.sold without vin or owner email');
      return Promise.resolve();
    }
    this.logger.log(`Received the sale of the vehicle ${event.vin}`);
    return Promise.resolve();
  }
}
