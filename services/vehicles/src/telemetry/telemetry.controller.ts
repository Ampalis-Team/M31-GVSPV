import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser, type TokenUser } from '../auth/user.decorator';
import { TelemetryService } from './telemetry.service';

@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('vehicles/:id/telemetry')
export class TelemetryController {
  constructor(private readonly telemetry: TelemetryService) {}

  @Get()
  @Roles('owner')
  findLatest(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: TokenUser,
    @Req() request: Request,
  ) {
    return this.telemetry.findLatest(
      id,
      user.email,
      request.headers.authorization!,
    );
  }
}
