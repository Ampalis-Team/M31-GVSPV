import { ApiProperty } from '@nestjs/swagger';
import { Organization } from '../users/organization.entity';

export class DealerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  address: string;

  @ApiProperty()
  phone: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  createdAt: Date;
}

// A dealer always has its contacts: the fallback only covers the nullable
// columns, which the manufacturer leaves empty.
export function toDealerDto(dealer: Organization): DealerDto {
  return {
    id: dealer.id,
    name: dealer.name,
    address: dealer.address ?? '',
    phone: dealer.phone ?? '',
    email: dealer.email ?? '',
    createdAt: dealer.createdAt,
  };
}
