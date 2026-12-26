import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTrimDto } from './dto/create-trim.dto';
import { Trim } from './trim.entity';
import { Variant } from './variant.entity';
import { COMMON_SIGNALS } from './signals';

@Injectable()
export class TrimsService {
  constructor(
    @InjectRepository(Trim) private readonly trims: Repository<Trim>,
    @InjectRepository(Variant) private readonly variants: Repository<Variant>,
  ) {}

  async create(variantId: string, dto: CreateTrimDto): Promise<Trim> {
    if (!(await this.variants.existsBy({ id: variantId })))
      throw new NotFoundException('Variant not found');
    const trim = this.trims.create(dto);
    return this.trims.save(
      this.trims.merge(trim, {
        variant: { id: variantId },
        // Every trim has the common signals, even when the request leaves them out.
        signals: [...new Set([...COMMON_SIGNALS, ...dto.signals])],
      }),
    );
  }

  async findOne(id: string): Promise<Trim> {
    const trim = await this.trims.findOne({
      where: { id },
      relations: { variant: { model: true } },
    });
    if (!trim) throw new NotFoundException('Trim not found');
    return trim;
  }
}
