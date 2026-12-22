import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Variant } from './variant.entity';

@Entity()
export class Trim {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @ManyToOne(() => Variant, (variant) => variant.trims, { nullable: false })
  variant: Variant;
}
