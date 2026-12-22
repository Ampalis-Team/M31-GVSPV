import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CreateModelDto } from './dto/create-model.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ModelsService } from './models.service';

@Controller('models')
export class ModelsController {
  constructor(private readonly models: ModelsService) {}

  @Post()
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
  addVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateVariantDto,
  ) {
    return this.models.addVariant(id, dto);
  }
}
