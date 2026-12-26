import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Get,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CreateTrimDto } from './dto/create-trim.dto';
import { TrimsService } from './trims.service';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';

@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller()
export class TrimsController {
  constructor(private readonly trims: TrimsService) {}

  @Post('variants/:id/trims')
  @Roles('manufacturer_admin')
  create(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateTrimDto) {
    return this.trims.create(id, dto);
  }

  @Get('trims/:id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.trims.findOne(id);
  }
}
