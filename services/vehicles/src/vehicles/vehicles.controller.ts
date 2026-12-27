import {
  Body,
  Controller,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { AssignDealerDto } from './dto/assign-dealer.dto';
import { VehiclesService } from './vehicles.service';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';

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
}
