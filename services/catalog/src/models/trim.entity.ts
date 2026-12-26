import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Variant } from './variant.entity';

@Entity()
export class Trim {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  // Without a default, synchronize cannot add these columns to existing trims.
  @Column('text', { array: true, default: [] })
  features: string[];

  @Column('text', { array: true, default: [] })
  signals: string[];

  @ManyToOne(() => Variant, (variant) => variant.trims, { nullable: false })
  variant: Variant;
}
