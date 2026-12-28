import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Owner } from '../owners/owner.entity';

@Entity()
export class Vehicle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  vin: string;

  // Id of a trim in catalog: another database, so it cannot be a foreign key.
  @Column('uuid')
  trimId: string;

  @Column('date')
  productionDate: string;

  // Id of a dealer in identity, null until the vehicle is assigned.
  @Column('uuid', { nullable: true })
  dealerId: string | null;

  // Null until the vehicle is sold: a vehicle has one owner at a time.
  @Column('uuid', { nullable: true })
  ownerId: string | null;

  @ManyToOne(() => Owner)
  @JoinColumn({ name: 'ownerId' })
  owner?: Owner;

  @Column('timestamptz', { nullable: true })
  soldAt: Date | null;
}
