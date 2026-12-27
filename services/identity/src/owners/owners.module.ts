import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { OwnersService } from './owners.service';

@Module({
  imports: [EventsModule, InvitationsModule],
  providers: [OwnersService],
})
export class OwnersModule {}
