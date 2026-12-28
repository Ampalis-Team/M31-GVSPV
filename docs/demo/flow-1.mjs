// Flow 1, catalog and dealer network: from the login of the manufacturer to a
// vehicle assigned to a dealer.
// Usage: node docs/demo/flow-1.mjs [--no-pause]
import { existsSync } from 'node:fs';
import { note, request, stop } from './demo.mjs';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const { FIRST_ADMIN_EMAIL: email, FIRST_ADMIN_PASSWORD: password } = process.env;
if (!email || !password) stop('Set FIRST_ADMIN_EMAIL and FIRST_ADMIN_PASSWORD in .env (see .env.example).');

// The hybrid of simulator/config.json: once registered, its telemetry is saved.
const VIN = 'AMPGVSPV000000001';

const model = { name: 'Aurora', bodyType: 'SUV' };
await request('Refused: a new model without a token', { path: '/catalog/models', body: model, expect: 401 });

const { accessToken: token } = await request('The manufacturer admin logs in', {
  path: '/identity/auth/login',
  body: { email, password },
  expect: 200,
});

const { id: modelId } = await request('Create a model', { path: '/catalog/models', body: model, token, expect: 201 });

const { id: variantId } = await request('Add a variant: it starts with its base trim', {
  path: `/catalog/models/${modelId}/variants`,
  body: {
    name: '1.6 Plug-in Hybrid',
    engine: '1.6 petrol and electric motor',
    fuelType: 'plug-in hybrid',
    powerKw: 132,
    emissionClass: 'Euro 6e',
    productionStartYear: 2026,
    maintenanceIntervalMonths: 12,
    maintenanceIntervalKm: 20000,
  },
  token,
  expect: 201,
});

const { id: trimId } = await request('Add a trim with the signals its owner will see', {
  path: `/catalog/variants/${variantId}/trims`,
  body: {
    name: 'Premium',
    features: ['Heated seats', 'Rear camera'],
    signals: [
      'Vehicle.Exterior.AirTemperature',
      'Vehicle.Powertrain.TractionBattery.StateOfCharge.Displayed',
      'Vehicle.Powertrain.FuelSystem.RelativeLevel',
      'Vehicle.Chassis.Axle.Row1.Wheel.Left.Tire.Pressure',
      'Vehicle.Chassis.Axle.Row1.Wheel.Right.Tire.Pressure',
    ],
  },
  token,
  expect: 201,
});

const { id: dealerId } = await request('Register a dealer and invite its first admin', {
  path: '/identity/dealers',
  body: {
    name: 'Concessionaria Rossi',
    address: 'Via Roma 1, Padova',
    phone: '+39 049 1234567',
    email: 'info@rossi.example.com',
    adminEmail: 'operatore@rossi.example.com',
  },
  token,
  expect: 201,
});
note('The invitation is a simulated email in the log: docker compose logs identity');

const vehicle = { vin: VIN, trimId, productionDate: '2026-12-01' };
await request('Register a vehicle: vehicles checks the trim in catalog', {
  path: '/vehicles/vehicles',
  body: vehicle,
  token,
  expect: 201,
});
await request('Refused: the same VIN again', { path: '/vehicles/vehicles', body: vehicle, token, expect: 409 });

await request('Assign the vehicle to the dealer: vehicles checks the dealer in identity', {
  method: 'PUT',
  path: `/vehicles/vehicles/${VIN}/dealer`,
  body: { dealerId },
  token,
  expect: 200,
});
note(`Flow 1 completed: ${VIN} is assigned to Concessionaria Rossi.`);
