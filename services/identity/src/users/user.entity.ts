import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Organization } from './organization.entity';
import type { Role } from './role';

@Entity()
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Stored in lowercase, so the same address written differently is one user.
  @Column({ unique: true })
  email: string;

  // Null while the account is pending: the user sets it from the invitation link.
  @Column({ type: 'varchar', nullable: true })
  passwordHash: string | null;

  @Column({ type: 'varchar' })
  role: Role;

  // Owners do not belong to an organization.
  @Column({ type: 'uuid', nullable: true })
  organizationId: string | null;

  @ManyToOne(() => Organization, { nullable: true })
  @JoinColumn({ name: 'organizationId' })
  organization: Organization | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
