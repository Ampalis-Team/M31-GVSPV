import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FirstAdminService } from './first-admin.service';
import { Organization } from './organization.entity';
import { User } from './user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Organization])],
  providers: [FirstAdminService],
})
export class UsersModule {}
