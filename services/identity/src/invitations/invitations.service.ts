import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, EntityManager, IsNull, MoreThan } from 'typeorm';
import { hashPassword } from '../users/password';
import { User } from '../users/user.entity';
import { Invitation } from './invitation.entity';

// Seven days, as in the API contract.
const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
// Address of identity through Nginx (#20), in the form given by the API contract.
const INVITATION_BASE_URL = 'http://localhost:8080/api/identity/invitations';

export interface CreatedInvitation {
  url: string;
  expiresAt: Date;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class InvitationsService {
  constructor(private readonly dataSource: DataSource) {}

  // Takes the manager of the caller's transaction, so the invitation is saved
  // together with the account it activates.
  async create(manager: EntityManager, user: User): Promise<CreatedInvitation> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    await manager.save(Invitation, {
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt,
    });
    return { url: `${INVITATION_BASE_URL}/${token}/accept`, expiresAt };
  }

  async accept(token: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.dataSource.transaction(async (manager) => {
      const invitation = await manager.findOneBy(Invitation, {
        tokenHash: hashToken(token),
      });
      if (!invitation) throw new NotFoundException('Invitation not found');

      // Checked and marked as used in one statement: with two requests at the
      // same time only the first one sets the password.
      const now = new Date();
      const { affected } = await manager.update(
        Invitation,
        { id: invitation.id, acceptedAt: IsNull(), expiresAt: MoreThan(now) },
        { acceptedAt: now },
      );
      if (!affected) {
        throw new GoneException('Invitation expired or already used');
      }

      // The password is what turns a pending account into an active one.
      await manager.update(User, invitation.userId, { passwordHash });
    });
  }
}
