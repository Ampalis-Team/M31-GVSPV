import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Model } from './model.entity';
import { ModelsController } from './models.controller';
import { ModelsService } from './models.service';
import { Trim } from './trim.entity';
import { Variant } from './variant.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Model, Variant, Trim])],
  controllers: [ModelsController],
  providers: [ModelsService],
})
export class ModelsModule {}
