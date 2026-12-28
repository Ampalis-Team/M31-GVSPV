import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Vehicle } from '../vehicles/vehicle.entity';

// Latest value of a signal of a vehicle: one row for each pair, never a history.
@Entity()
export class Measure {
  @PrimaryColumn('uuid')
  vehicleId: string;

  @ManyToOne(() => Vehicle)
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Vehicle;

  // VSS path, for example Vehicle.Speed.
  @PrimaryColumn()
  signal: string;

  // As received, without converting the unit. jsonb holds numbers and booleans.
  @Column('jsonb')
  value: number | boolean;

  @Column('timestamptz')
  measuredAt: Date;
}
