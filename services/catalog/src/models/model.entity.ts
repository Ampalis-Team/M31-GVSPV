import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Variant } from './variant.entity';

@Entity()
export class Model {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  bodyType: string;

  @OneToMany(() => Variant, (variant) => variant.model)
  variants: Variant[];
}
