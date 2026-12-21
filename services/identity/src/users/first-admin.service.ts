import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Organization } from './organization.entity';
import { hashPassword } from './password';
import { User } from './user.entity';

@Injectable()
export class FirstAdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(FirstAdminService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.config
      .get<string>('FIRST_ADMIN_EMAIL', '')
      .trim()
      .toLowerCase();
    const password = this.config.get<string>('FIRST_ADMIN_PASSWORD', '');
    // Compose passes an unset variable as an empty string, so check the value too.
    if (!email || password.length < 8) {
      throw new Error(
        'Set FIRST_ADMIN_EMAIL and FIRST_ADMIN_PASSWORD (at least 8 characters) in .env',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      // Runs at every start: an existing admin is kept, its password is not reset.
      if (await manager.existsBy(User, { email })) return;

      // The PoC has a single manufacturer: reuse it if it already exists.
      const manufacturer =
        (await manager.findOneBy(Organization, { type: 'manufacturer' })) ??
        (await manager.save(Organization, {
          type: 'manufacturer',
          name: 'Manufacturer',
        }));
      await manager.save(User, {
        email,
        passwordHash: await hashPassword(password),
        role: 'manufacturer_admin',
        organizationId: manufacturer.id,
      });
      this.logger.log(`Created the first manufacturer admin ${email}`);
    });
  }
}
