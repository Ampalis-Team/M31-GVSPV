const isNumber = (value: unknown) => typeof value === 'number';
const isBoolean = (value: unknown) => typeof value === 'boolean';
const isNotNegative = (value: unknown) =>
  typeof value === 'number' && value >= 0;
const isPercentage = (value: unknown) =>
  typeof value === 'number' && value >= 0 && value <= 100;

export const ODOMETER = 'Vehicle.TraveledDistance';

const BATTERY = 'Vehicle.Powertrain.TractionBattery';
const FUEL = 'Vehicle.Powertrain.FuelSystem';
const TIRES = ['Row1', 'Row2'].flatMap((row) =>
  ['Left', 'Right'].map(
    (side) => `Vehicle.Chassis.Axle.${row}.Wheel.${side}.Tire`,
  ),
);

// The paths of docs/contracts/events.md, each with the check of its values.
export const SIGNAL_CHECKS = new Map<string, (value: unknown) => boolean>([
  [ODOMETER, isNotNegative],
  ['Vehicle.Speed', isNumber],
  ['Vehicle.Powertrain.Range', isNotNegative],
  ['Vehicle.Exterior.AirTemperature', isNumber],
  [`${BATTERY}.StateOfCharge.Displayed`, isPercentage],
  [`${BATTERY}.Charging.IsCharging`, isBoolean],
  [`${BATTERY}.StateOfHealth`, isPercentage],
  [`${BATTERY}.NetCapacity`, isNumber],
  [`${FUEL}.RelativeLevel`, isPercentage],
  [`${FUEL}.AverageConsumption`, isNumber],
  ['Vehicle.Powertrain.CombustionEngine.EngineCoolant.Temperature', isNumber],
  ...TIRES.map((tire) => [`${tire}.Pressure`, isNumber] as const),
  ...TIRES.map((tire) => [`${tire}.IsPressureLow`, isBoolean] as const),
]);
