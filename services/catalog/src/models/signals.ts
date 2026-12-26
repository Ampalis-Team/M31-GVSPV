const TIRES = ['Row1', 'Row2'].flatMap((row) =>
  ['Left', 'Right'].map(
    (side) => `Vehicle.Chassis.Axle.${row}.Wheel.${side}.Tire`,
  ),
);

// Common to every trim. The base one starts with these, otherwise its owner
// would see no data.
export const COMMON_SIGNALS = [
  'Vehicle.TraveledDistance',
  'Vehicle.Speed',
  'Vehicle.Powertrain.Range',
];

// Same paths as the telemetry in docs/contracts/events.md, so that vehicles can
// match a profile with the measures it receives.
export const SIGNALS = [
  ...COMMON_SIGNALS,
  'Vehicle.Exterior.AirTemperature',
  'Vehicle.Powertrain.TractionBattery.StateOfCharge.Displayed',
  'Vehicle.Powertrain.TractionBattery.Charging.IsCharging',
  'Vehicle.Powertrain.TractionBattery.StateOfHealth',
  'Vehicle.Powertrain.TractionBattery.NetCapacity',
  'Vehicle.Powertrain.FuelSystem.RelativeLevel',
  'Vehicle.Powertrain.FuelSystem.AverageConsumption',
  'Vehicle.Powertrain.CombustionEngine.EngineCoolant.Temperature',
  ...TIRES.map((tire) => `${tire}.Pressure`),
  ...TIRES.map((tire) => `${tire}.IsPressureLow`),
];
