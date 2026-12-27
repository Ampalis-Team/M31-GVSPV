export type SignalStatus = 'updated' | 'outdated' | 'unavailable';

export class SignalDto {
  // VSS path, for example Vehicle.Speed.
  signal: string;
  // Null when the vehicle has never sent this signal.
  value: number | boolean | null;
  // Null for the signals that are true or false.
  unit: string | null;
  measuredAt: Date | null;
  status: SignalStatus;
}
