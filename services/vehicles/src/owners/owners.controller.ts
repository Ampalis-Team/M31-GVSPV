import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CreateOwnerDto } from './dto/create-owner.dto';
import { OwnersService } from './owners.service';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser, type TokenUser } from '../auth/user.decorator';

@ApiBearerAuth()
@UseGuards(JwtGuard)
@Roles('dealer_admin')
@Controller('owners')
export class OwnersController {
  constructor(private readonly owners: OwnersService) {}

  @Post()
  create(@Body() dto: CreateOwnerDto, @CurrentUser() user: TokenUser) {
    // The token of a dealer_admin always has its organizationId.
    return this.owners.create(dto, user.organizationId!);
  }
}
