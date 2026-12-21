import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from './organization.entity';
import { User } from './user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Organization])],
})
export class UsersModule {}
