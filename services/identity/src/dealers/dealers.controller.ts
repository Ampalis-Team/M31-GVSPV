import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/roles.decorator';
import { CreateDealerDto } from './create-dealer.dto';
import { DealerDto, toDealerDto } from './dealer.dto';
import { DealersService } from './dealers.service';

@ApiTags('dealers')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('dealers')
export class DealersController {
  constructor(private readonly dealers: DealersService) {}

  @Post()
  @Roles('manufacturer_admin')
  @ApiCreatedResponse({ type: DealerDto })
  async create(@Body() dto: CreateDealerDto): Promise<DealerDto> {
    return toDealerDto(await this.dealers.create(dto));
  }

  // No @Roles: the other services call it with the token of their own user.
  @Get(':id')
  @ApiOkResponse({ type: DealerDto })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<DealerDto> {
    return toDealerDto(await this.dealers.findOne(id));
  }
}
