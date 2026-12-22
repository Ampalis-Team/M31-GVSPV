import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateModelDto } from './dto/create-model.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { Model } from './model.entity';
import { Variant } from './variant.entity';

@Injectable()
export class ModelsService {
  constructor(
    @InjectRepository(Model) private readonly models: Repository<Model>,
    @InjectRepository(Variant) private readonly variants: Repository<Variant>,
  ) {}

  create(dto: CreateModelDto): Promise<Model> {
    return this.models.save(this.models.create(dto));
  }

  findAll(): Promise<Model[]> {
    return this.models.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Model> {
    const model = await this.models.findOne({
      where: { id },
      relations: { variants: { trims: true } },
    });
    if (!model) throw new NotFoundException('Model not found');
    return model;
  }

  async addVariant(modelId: string, dto: CreateVariantDto): Promise<Variant> {
    if (!(await this.models.existsBy({ id: modelId })))
      throw new NotFoundException('Model not found');
    return this.variants.save(
      this.variants.create({
        ...dto,
        model: { id: modelId },
        trims: [{ name: 'Base' }],
      }),
    );
  }
}
