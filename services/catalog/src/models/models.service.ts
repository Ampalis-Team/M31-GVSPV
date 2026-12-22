import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateModelDto } from './dto/create-model.dto';
import { Model } from './model.entity';

@Injectable()
export class ModelsService {
  constructor(
    @InjectRepository(Model) private readonly models: Repository<Model>,
  ) {}

  create(dto: CreateModelDto): Promise<Model> {
    return this.models.save(this.models.create(dto));
  }

  findAll(): Promise<Model[]> {
    return this.models.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Model> {
    const model = await this.models.findOneBy({ id });
    if (!model) throw new NotFoundException('Model not found');
    return model;
  }
}
