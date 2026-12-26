import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '../events/events.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { Organization } from '../users/organization.entity';
import { DealersController } from './dealers.controller';
import { DealersService } from './dealers.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Organization]),
    InvitationsModule,
    EventsModule,
  ],
  controllers: [DealersController],
  providers: [DealersService],
})
export class DealersModule {}
