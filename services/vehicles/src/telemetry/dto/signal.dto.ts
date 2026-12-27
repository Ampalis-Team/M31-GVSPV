export type SignalStatus = 'updated' | 'outdated' | 'unavailable';

export class SignalDto {
  // VSS path, for example Vehicle.Speed.
  signal: string;
  // Null when the vehicle has never sent this signal.
  value: number | boolean | null;
  measuredAt: Date | null;
  status: SignalStatus;
}
