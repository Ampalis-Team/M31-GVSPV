export class OwnedVehicleDto {
  id: string;
  // Partly hidden: only the last 4 characters are readable.
  vin: string;
  model: string;
  variant: string;
  trim: string;
}
