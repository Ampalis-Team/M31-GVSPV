// Flow 2, sale and owner access: from the account of the dealer admin to the
// owner who sees the data of the vehicle. It continues on the data of flow 1.
// Usage: node docs/demo/flow-2.mjs [--no-pause]
import { invitationPath, note, request } from './demo.mjs';

// The vehicle and the dealer admin of flow 1.
const VIN = 'AMPGVSPV000000001';
const DEALER_ADMIN = 'operatore@rossi.example.com';
const OWNER = 'mario.rossi@example.com';
// Chosen here for both accounts: they exist only in the local data of the demo.
const password = 'demo-password';

await request('The dealer admin accepts the invitation and chooses the password', {
  path: await invitationPath(DEALER_ADMIN),
  body: { password },
  expect: 204,
});
const { accessToken: dealerToken } = await request('The dealer admin logs in', {
  path: '/identity/auth/login',
  body: { email: DEALER_ADMIN, password },
  expect: 200,
});

const { id: ownerId } = await request('Register the owner', {
  path: '/vehicles/owners',
  body: { firstName: 'Mario', lastName: 'Rossi', email: OWNER, phone: '+39 333 1234567' },
  token: dealerToken,
  expect: 201,
});

const sale = { path: `/vehicles/vehicles/${VIN}/sale`, body: { ownerId }, token: dealerToken };
await request('Sell the vehicle: identity creates the account of the owner from the event', { ...sale, expect: 201 });
await request('Refused: the same vehicle again', { ...sale, expect: 409 });

await request('The owner accepts the invitation and chooses the password', {
  path: await invitationPath(OWNER),
  body: { password },
  expect: 204,
});
const { accessToken: ownerToken } = await request('The owner logs in', {
  path: '/identity/auth/login',
  body: { email: OWNER, password },
  expect: 200,
});

const [vehicle] = await request('The owner sees the vehicles bought', {
  method: 'GET',
  path: '/vehicles/vehicles',
  token: ownerToken,
  expect: 200,
});
await request('The owner sees the latest data of the vehicle', {
  method: 'GET',
  path: `/vehicles/vehicles/${vehicle.id}/telemetry`,
  token: ownerToken,
  expect: 200,
  until: (signals) => signals.every?.(({ status }) => status === 'updated'),
  missing: 'The data is not up to date: check that the simulator is running with "docker compose logs simulator".',
});
await request('Refused: the dealer admin asks for the vehicles of an owner', {
  method: 'GET',
  path: '/vehicles/vehicles',
  token: dealerToken,
  expect: 403,
});
note('Flow 2 completed: the owner sees the data sent by the simulator.');
