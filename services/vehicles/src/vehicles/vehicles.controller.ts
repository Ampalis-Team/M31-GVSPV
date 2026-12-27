import {
  Body,
  Controller,
  Param,
  Post,
  Get,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { AssignDealerDto } from './dto/assign-dealer.dto';
import { SellVehicleDto } from './dto/sell-vehicle.dto';
import { VehiclesService } from './vehicles.service';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser, type TokenUser } from '../auth/user.decorator';

@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Post()
  @Roles('manufacturer_admin')
  create(@Body() dto: CreateVehicleDto, @Req() request: Request) {
    // The guard has already refused the requests without this header.
    return this.vehicles.create(dto, request.headers.authorization!);
  }

  @Get()
  @Roles('owner')
  findOwned(@CurrentUser() user: TokenUser, @Req() request: Request) {
    return this.vehicles.findOwned(user.email, request.headers.authorization!);
  }

  @Put(':vin/dealer')
  @Roles('manufacturer_admin')
  assignDealer(
    @Param('vin') vin: string,
    @Body() dto: AssignDealerDto,
    @Req() request: Request,
  ) {
    return this.vehicles.assignDealer(
      vin,
      dto.dealerId,
      request.headers.authorization!,
    );
  }

  @Post(':vin/sale')
  @Roles('dealer_admin')
  sell(
    @Param('vin') vin: string,
    @Body() dto: SellVehicleDto,
    @CurrentUser() user: TokenUser,
  ) {
    // The token of a dealer_admin always has its organizationId.
    return this.vehicles.sell(vin, dto.ownerId, user.organizationId!);
  }
}
