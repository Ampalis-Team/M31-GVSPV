import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from '../users/organization.entity';
import { User } from '../users/user.entity';
import { DealersController } from './dealers.controller';
import { DealersService } from './dealers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Organization, User])],
  controllers: [DealersController],
  providers: [DealersService],
})
export class DealersModule {}
