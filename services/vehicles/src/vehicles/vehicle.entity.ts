import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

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
}
