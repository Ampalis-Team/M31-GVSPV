import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CreateModelDto } from './dto/create-model.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ModelsService } from './models.service';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';

@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('models')
export class ModelsController {
  constructor(private readonly models: ModelsService) {}

  @Post()
  @Roles('manufacturer_admin')
  create(@Body() dto: CreateModelDto) {
    return this.models.create(dto);
  }

  @Get()
  findAll() {
    return this.models.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.models.findOne(id);
  }

  @Post(':id/variants')
  @Roles('manufacturer_admin')
  addVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateVariantDto,
  ) {
    return this.models.addVariant(id, dto);
  }
}
