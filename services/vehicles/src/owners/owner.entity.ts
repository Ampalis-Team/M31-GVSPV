import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity()
// Two dealers can have the same customer, but each one registers it only once.
@Unique(['dealerId', 'email'])
export class Owner {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Dealer that registered the owner: its id in identity, taken from the token.
  @Column('uuid')
  dealerId: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  // Stored in lowercase, like the emails of the accounts in identity.
  @Column()
  email: string;

  @Column()
  phone: string;
}
