import { IsUUID } from 'class-validator';

export class SellVehicleDto {
  @IsUUID()
  ownerId: string;
}
