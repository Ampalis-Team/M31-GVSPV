import { IsUUID } from 'class-validator';

export class AssignDealerDto {
  @IsUUID()
  dealerId: string;
}
