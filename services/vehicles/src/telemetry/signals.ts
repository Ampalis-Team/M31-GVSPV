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

// How the owner reads each number: the raw value is divided by the divisor. The
// signals that are true or false have no unit, so they are not here.
export const SIGNAL_UNITS = new Map([
  [ODOMETER, { unit: 'km', divisor: 1000 }],
  ['Vehicle.Speed', { unit: 'km/h', divisor: 1 }],
  ['Vehicle.Powertrain.Range', { unit: 'km', divisor: 1000 }],
  ['Vehicle.Exterior.AirTemperature', { unit: '°C', divisor: 1 }],
  [`${BATTERY}.StateOfCharge.Displayed`, { unit: '%', divisor: 1 }],
  [`${BATTERY}.StateOfHealth`, { unit: '%', divisor: 1 }],
  [`${BATTERY}.NetCapacity`, { unit: 'kWh', divisor: 1 }],
  [`${FUEL}.RelativeLevel`, { unit: '%', divisor: 1 }],
  [`${FUEL}.AverageConsumption`, { unit: 'l/100km', divisor: 1 }],
  [
    'Vehicle.Powertrain.CombustionEngine.EngineCoolant.Temperature',
    { unit: '°C', divisor: 1 },
  ],
  ...TIRES.map(
    (tire) => [`${tire}.Pressure`, { unit: 'bar', divisor: 100 }] as const,
  ),
]);
