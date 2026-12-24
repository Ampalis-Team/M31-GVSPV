import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Model } from './model.entity';
import { Trim } from './trim.entity';

@Entity()
export class Variant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  engine: string;

  @Column()
  fuelType: string;

  @Column('int')
  powerKw: number;

  @Column()
  emissionClass: string;

  @Column('int')
  productionStartYear: number;

  @Column('int', { nullable: true })
  productionEndYear: number | null;

  @Column('int')
  maintenanceIntervalMonths: number;

  @Column('int')
  maintenanceIntervalKm: number;

  @ManyToOne(() => Model, (model) => model.variants, { nullable: false })
  model: Model;

  @OneToMany(() => Trim, (trim) => trim.variant, { cascade: true })
  trims: Trim[];
}
