# API contracts

This document defines how the services of the PoC authenticate requests and the conventions of their REST APIs. Events on NATS JetStream are defined in `events.md`.

Codes such as PR-03 and RS-06 are use cases and requirements of the *Analisi dei Requisiti*; codes such as VE6-D13 are decisions taken with M31 S.r.l.

## 1. Authentication

### Token

- A JWT signed with HS256 using `JWT_SECRET`, set in the `.env` at the root of the repository and the same for every service.
- `identity` issues it at login; the other services only verify it.
- Clients send it in the header `Authorization: Bearer <token>`.
- It lasts 8 hours. The PoC has no refresh token: after it expires the user logs in again.

### Claims

| Claim | Type | Description |
| --- | --- | --- |
| `sub` | UUID | Id of the user in `identity` |
| `email` | string | Email of the user |
| `role` | string | `manufacturer_admin`, `dealer_admin` or `owner` |
| `organizationId` | UUID | The dealer the user works for; present only for `dealer_admin` |
| `iat` | number | Issue time, in seconds since the epoch |
| `exp` | number | Expiry time, in seconds since the epoch |

Example payload:

```json
{
  "sub": "5b1f8f8e-2f4a-4c55-9a8e-6f0c1d2e3a4b",
  "email": "operatore@example.com",
  "role": "dealer_admin",
  "organizationId": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f",
  "iat": 1797760800,
  "exp": 1797789600
}
```

### Roles

| Role | What it can do in the PoC |
| --- | --- |
| `manufacturer_admin` | Change the catalog, register vehicles and dealers, assign vehicles to dealers, create and start recall campaigns |
| `dealer_admin` | Register owners and sales of the vehicles assigned to its dealer, complete the appointments of its dealer and read its notifications (in the PoC the first administrator of a dealer does this as well) |
| `owner` | Read its own vehicles and their latest data, book appointments, read its own notifications |

### How services verify the token

Each service has its own guard of a few lines, without a shared library:

1. It reads the `Authorization` header; without a bearer token it answers `401`.
2. It verifies the signature, accepting only HS256, and the expiry with `JWT_SECRET`; if either fails it answers `401`.
3. It puts the claims on `request.user`.
4. A `@Roles(...)` decorator lists the roles allowed on an endpoint; any other role gets `403`.
5. The service limits the data to the user: a `dealer_admin` works only on its `organizationId`, an `owner` only on what belongs to its `email`.

Example with `@nestjs/jwt`:

```ts
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      request.user = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException();
    }
    const roles = this.reflector.getAllAndOverride<string[]>(ROLES, [context.getHandler(), context.getClass()]);
    if (roles && !roles.includes(request.user.role)) throw new ForbiddenException();
    return true;
  }
}
```

## 2. Stack of the services

### Nest.js services

| Need | Package |
| --- | --- |
| Configuration from environment variables | `@nestjs/config` |
| OpenAPI page on `/docs` | `@nestjs/swagger` |
| Validation of request bodies | `class-validator`, `class-transformer` |
| PostgreSQL | TypeORM with `@nestjs/typeorm` and `pg`; the schema is created at startup (`synchronize: true`, the code is throwaway) |
| JWT | `@nestjs/jwt` |
| NATS JetStream | `@nats-io/transport-node`, `@nats-io/jetstream` |

The Go simulator uses `github.com/nats-io/nats.go` with its `jetstream` package.

### `notifications`

`notifications` is a support service with few functions, so it is Node.js with TypeScript and no framework (VE6-D13). It adds no new technology: its libraries are the ones that the packages above already use.

| Need | Package |
| --- | --- |
| HTTP | `node:http` |
| OpenAPI page on `/docs` | a description written by hand, shown with `swagger-ui-dist` |
| PostgreSQL | `pg`; the tables are created at startup if they are missing |
| JWT | `jsonwebtoken`, with the same checks as the guard above |
| NATS JetStream | `@nats-io/transport-node`, `@nats-io/jetstream` |

The conventions of section 3 apply to it too, including the body of the errors. The description needs an empty `"servers": []`, which the gateway replaces with the address of the service.

### Environment variables

Every service except the simulator reads `PORT` (3000), `DATABASE_URL` and `JWT_SECRET`; the services that publish or consume events also read `NATS_URL`.

## 3. API conventions

- Bodies are JSON with camelCase names.
- Ids are UUIDs generated by the service; dates are ISO 8601 in UTC, for example `2026-12-20T10:00:00Z`.
- Paths use plural nouns in lowercase: `/dealers`, `/dealers/{id}`.
- Bodies are validated with a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`): unknown fields are rejected.
- Errors use the default body of Nest.js: `{ "statusCode": 400, "message": "...", "error": "Bad Request" }`; for validation errors `message` is a list.
- Each service publishes its OpenAPI page on `/docs` and the JSON description on `/docs-json`.

### Status codes

| Code | When |
| --- | --- |
| `200` | Read or action with a body in the answer |
| `201` | Resource created; the body is the new resource |
| `204` | Action without a body in the answer |
| `400` | Invalid body or parameters |
| `401` | Missing, invalid or expired token; wrong credentials |
| `403` | Valid token, but the role or the organization cannot do this |
| `404` | Resource not found |
| `409` | Conflict with the current state, for example a VIN or an email already registered |
| `410` | Invitation expired or already used |
| `502` | Another service does not answer, or answers with an unexpected error |

### Addresses

| Service | In Compose | From the computer | Through Nginx |
| --- | --- | --- | --- |
| `identity` | `http://identity:3000` | `http://localhost:3001` | `http://localhost:8080/api/identity/` |
| `catalog` | `http://catalog:3000` | `http://localhost:3002` | `http://localhost:8080/api/catalog/` |
| `vehicles` | `http://vehicles:3000` | `http://localhost:3003` | `http://localhost:8080/api/vehicles/` |
| `appointments` | `http://appointments:3000` | `http://localhost:3004` | `http://localhost:8080/api/appointments/` |
| `recalls` | `http://recalls:3000` | `http://localhost:3005` | `http://localhost:8080/api/recalls/` |
| `notifications` | `http://notifications:3000` | `http://localhost:3006` | `http://localhost:8080/api/notifications/` |

### Calls between services

- A service reads the address of another one from a variable: `IDENTITY_URL`, `CATALOG_URL`, `VEHICLES_URL`.
- It forwards the `Authorization` header of the request it is serving, so the called service verifies the same user.
- Endpoints offered to other services, such as `GET /dealers/{id}` of `identity` and `GET /trims/{id}` of `catalog`, accept any valid token. The two of `vehicles` in the table below accept only one role, because they give data about owners and vehicles.
- `notifications` calls no other service: events come without the token of a user. For this reason an event carries all the data its consumers need.

| Caller | Call | Why |
| --- | --- | --- |
| `vehicles` | `GET /trims/{id}` of `catalog` | The trim exists; its names and signals |
| `vehicles` | `GET /dealers/{id}` of `identity` | The dealer exists |
| `appointments` | `GET /vehicles/{id}` of `vehicles` | The vehicle belongs to the owner; the data the dealer needs |
| `appointments` | `GET /dealers/{id}` of `identity` | The dealer exists; its name |
| `recalls` | `GET /models/{id}` of `catalog` | The trims of a model and of its variants |
| `recalls` | `POST /vehicles/search` of `vehicles` | The vehicles that match a campaign |

## 4. Identity endpoints

| Method | Path | Who | Description | Issue |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/login` | anyone | Log in with email and password and receive the token | #14 |
| `POST` | `/dealers` | `manufacturer_admin` | Register a dealer and invite its first administrator | #15, #18 |
| `GET` | `/dealers` | any valid token | List the dealers, so that an owner can choose one | #69 |
| `GET` | `/dealers/{id}` | any valid token | Get a dealer; used by the other services | #15 |
| `POST` | `/invitations/{token}/accept` | anyone with the link | Set the password and activate the account | #27 |

The first `manufacturer_admin` is created at startup from `FIRST_ADMIN_EMAIL` and `FIRST_ADMIN_PASSWORD` (#12). Owner accounts are created from the event `vehicle.sold` (#29), not through the API.

### `POST /auth/login`

```json
{ "email": "admin@example.com", "password": "..." }
```

`200`:

```json
{ "accessToken": "<jwt>", "expiresIn": 28800 }
```

`401` for an unknown email, a wrong password or an account not yet activated, with the same message in every case.

### `POST /dealers`

```json
{
  "name": "Concessionaria Rossi",
  "address": "Via Roma 1, Padova",
  "phone": "+39 049 1234567",
  "email": "info@rossi.example.com",
  "adminEmail": "operatore@rossi.example.com"
}
```

`name`, `address`, `phone` and `email` are the contacts shown to the owners; `adminEmail` receives the invitation. All fields are required.

`201`:

```json
{
  "id": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f",
  "name": "Concessionaria Rossi",
  "address": "Via Roma 1, Padova",
  "phone": "+39 049 1234567",
  "email": "info@rossi.example.com",
  "createdAt": "2026-12-20T10:00:00Z"
}
```

`409` if a user with `adminEmail` already exists.

The administrator is created as a pending `dealer_admin` with an invitation valid for seven days; `identity` publishes `dealer.invited` and, in the PoC, writes the link in its log as a simulated email.

### `GET /dealers`

`200` with the list of the dealers, by name, each with the same body as the answer of `POST /dealers`.

### `GET /dealers/{id}`

`200` with the same body as the answer of `POST /dealers`; `404` if the dealer does not exist.

### `POST /invitations/{token}/accept`

`token` comes from the `invitationUrl` of `dealer.invited` and `owner.invited`, which has the form `http://localhost:8080/api/identity/invitations/<token>/accept`.

```json
{ "password": "at-least-8-characters" }
```

`204` if the account is activated; `404` if the invitation does not exist; `410` if it is expired or already used.

## 5. Vehicles endpoints

Only the ones added for the third and fourth flow; the others are on the OpenAPI page of `vehicles`.

| Method | Path | Who | Description | Issue |
| --- | --- | --- | --- | --- |
| `GET` | `/vehicles/{id}` | `owner` | Get one of its vehicles with the data an appointment needs; used by `appointments` | #69 |
| `POST` | `/vehicles/search` | `manufacturer_admin` | Find the vehicles of a recall campaign; used by `recalls` | #74 |

### `GET /vehicles/{id}`

`200`:

```json
{
  "id": "7c1f0c52-6f0b-4d0e-8a53-2f4e6a8b9c10",
  "vin": "AMPGVSPV000000001",
  "model": "Aurora",
  "variant": "1.6 Plug-in Hybrid",
  "trim": "Premium",
  "dealerId": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f",
  "owner": {
    "firstName": "Mario",
    "lastName": "Rossi",
    "email": "mario.rossi@example.com",
    "phone": "+39 333 1234567"
  }
}
```

`404` if the vehicle does not exist or belongs to someone else.

`dealerId` is the servicing dealer of the vehicle, the first one to propose for an appointment (PR-03). The VIN is complete because a dealer needs it to recognise the vehicle; the interface shows the one of `GET /vehicles`, partly hidden.

### `POST /vehicles/search`

```json
{
  "trimIds": ["3f0e6c1a-5d2b-4c8e-9a7f-1b2c3d4e5f60"],
  "producedFrom": "2026-01-01",
  "producedTo": "2026-12-31",
  "vins": ["AMPGVSPV000000002"]
}
```

Every field is optional, but at least one is required. A vehicle is found when one of these is true:

- its trim is in `trimIds` and its production date is in the range, first and last day included. A field that is missing does not count, but an empty `trimIds` finds nothing;
- its VIN is in `vins`, whatever the other fields say.

With only `vins`, only those vehicles are found.

`200`, by VIN:

```json
[
  { "vin": "AMPGVSPV000000001", "dealerId": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f", "sold": true },
  { "vin": "AMPGVSPV000000002", "dealerId": null, "sold": false }
]
```

`400` without any field, with a range that ends before it starts or with an invalid VIN. A VIN that is not registered is left out of the answer, without an error. `dealerId` is `null` for a vehicle not assigned yet.

The owner is never in the answer: the manufacturer may know that a vehicle is sold and its servicing dealer, not who bought it (RS-06).

## 6. Appointments endpoints

| Method | Path | Who | Description | Issue |
| --- | --- | --- | --- | --- |
| `GET` | `/availability-slots?dealerId={id}` | `owner` | List the free slots of a dealer | #69 |
| `POST` | `/appointments` | `owner` | Book a slot: the appointment is confirmed at once | #69 |
| `GET` | `/appointments` | `dealer_admin` | List the appointments of its dealer, by start time | #70 |
| `POST` | `/appointments/{id}/complete` | `dealer_admin` | Record that the job is done | #70 |

### Availability slots

In the PoC every dealer has the same slots, because the use case that sets them (CO-16) is not in the flow:

- one hour each, from Monday to Friday, starting at 07:00, 08:00, 09:00, 10:00, 13:00, 14:00, 15:00 and 16:00 UTC, which in winter are 8-12 and 14-18 in Italy;
- four places each, the default value of CO-16;
- from tomorrow to 14 days ahead.

A slot has no id: the dealer and `startsAt` identify it. Every job takes one place in one slot. A slot never has more appointments than places, not even with requests that arrive together.

`GET /availability-slots` answers `200` with the slots that still have places, by start time:

```json
[{ "startsAt": "2027-01-12T08:00:00Z", "freePlaces": 4 }]
```

`400` without a valid `dealerId`. Whether the dealer exists is checked only when the owner books.

### `POST /appointments`

```json
{
  "vehicleId": "7c1f0c52-6f0b-4d0e-8a53-2f4e6a8b9c10",
  "dealerId": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f",
  "startsAt": "2027-01-12T08:00:00Z",
  "serviceJobType": "scheduled_service",
  "notes": "Noise when braking"
}
```

`dealerId` can be any dealer, not only the servicing dealer of the vehicle (PR-03). `notes` is optional. The values of `serviceJobType` are the types of PR-03:

| Value | In the requirements |
| --- | --- |
| `scheduled_service` | tagliando |
| `unscheduled_maintenance` | manutenzione straordinaria |
| `periodic_check` | controllo periodico |
| `repair` | riparazione |
| `warranty` | intervento in garanzia |
| `other` | altro |

`201` with the appointment, which has the same fields in every answer: `id`, `status`, `startsAt`, `serviceJobType`, `notes`, `dealerId`, `dealerName`, `vehicle` (`vin`, `model`, `variant`, `trim`) and `owner` (`firstName`, `lastName`, `email`, `phone`). `status` is `confirmed` or `completed`; `notes` is `null` when it is missing.

`appointments` saves a copy of the data of the vehicle and of the owner: the chosen dealer may not be the servicing dealer, so it could not read them from `vehicles`.

`400` if the vehicle is not one of the owner's, the dealer does not exist or `startsAt` is not one of the slots; `409` if the slot is full. The appointment is saved only if `appointment.confirmed` is published.

### `POST /appointments/{id}/complete`

No body. `200` with the appointment, now `completed`; `403` if it belongs to another dealer; `404` if it does not exist; `409` if it is already completed. It is saved only if `appointment.completed` is published.

The mileage and the scheduled service done (CO-08, step 2a) are not in the PoC.

## 7. Recalls endpoints

| Method | Path | Who | Description | Issue |
| --- | --- | --- | --- | --- |
| `POST` | `/campaigns` | `manufacturer_admin` | Create a draft campaign and find its vehicles | #74 |
| `POST` | `/campaigns/{id}/activate` | `manufacturer_admin` | Find the vehicles again and start the campaign | #74 |

### `POST /campaigns`

```json
{
  "description": "Replacement of the front brake hoses",
  "types": ["mechanical_defect"],
  "endDate": "2027-06-30",
  "criteria": {
    "modelId": "91d3b5f7-2a4c-4e6f-8b0d-1c3e5a7f9b2d",
    "variantId": "c4e6a8b0-3d5f-4170-92b4-d6e8f0a1b2c3",
    "producedFrom": "2026-01-01",
    "producedTo": "2026-12-31",
    "vins": ["AMPGVSPV000000002"]
  }
}
```

- `types` has one or more of `software_update` and `mechanical_defect`; `endDate` is optional.
- `criteria` has at least one field. `variantId` needs `modelId`, because `catalog` gives the trims of a variant only together with its model.
- `recalls` turns the model, or its variant, into trims with `GET /models/{id}` of `catalog`, then calls `POST /vehicles/search` with the trims and the other criteria.

`201` with the campaign: the fields of the request, `id`, `status` (`draft` or `active`) and `vehicles`, the answer of the search. `endDate` is `null` when it is missing; `vehicles` can be empty (CA-15.2).

`400` if the model does not exist, the variant is not one of its variants or `vehicles` refuses the other criteria.

### `POST /campaigns/{id}/activate`

No body. The vehicles are searched again, because others may have been registered since the draft (CA-20). `200` with the campaign, now `active`; `404` if it does not exist; `409` if it is not a draft. It is saved only if `campaign.activated` is published.

## 8. Notifications endpoints

| Method | Path | Who | Description | Issue |
| --- | --- | --- | --- | --- |
| `GET` | `/notifications` | `owner`, `dealer_admin` | List its notifications, the newest first | #76 |
| `POST` | `/notifications/{id}/read` | `owner`, `dealer_admin` | Mark one of its notifications as read | #76 |

An `owner` has the notifications of its `email`; a `dealer_admin` has the ones of its `organizationId`, shared by all the users of the dealer (AC-07).

### `GET /notifications`

`200`:

```json
[
  {
    "id": "d0e2f4a6-7b8c-4d9e-a0b1-c2d3e4f5a6b7",
    "type": "appointment.confirmed",
    "occurredAt": "2027-01-08T10:00:00Z",
    "readAt": null,
    "data": {
      "appointmentId": "b2a4d7e0-1c3f-4a5b-8d6e-7f8091a2b3c4",
      "dealerName": "Concessionaria Rossi",
      "vin": "*************0001",
      "model": "Aurora",
      "serviceJobType": "scheduled_service",
      "startsAt": "2027-01-12T08:00:00Z"
    }
  }
]
```

`type` and `occurredAt` are the ones of the event; `readAt` is `null` until the notification is opened.

| `type` | `data` |
| --- | --- |
| `appointment.confirmed`, `appointment.completed` | `appointmentId`, `dealerName`, `vin`, `model`, `serviceJobType`, `startsAt`; for the dealer also `owner`, with `firstName` and `lastName` |
| `campaign.activated` | `campaignId`, `description`, `types`, `endDate`, `vin` |

There is no sentence in the answer: the interface writes it from `type` and `data`, in English and in Italian (VE8-D08). Only the simulated email has a text, in English.

For an owner the VIN is partly hidden, in the same form as in `GET /vehicles` of `vehicles`, so the interface can find the vehicle in that list.

### `POST /notifications/{id}/read`

No body. `204`, also if it was already read; `404` if it is not one of its notifications.

## 9. Development tokens

Until `identity` offers the login, `scripts/dev-token.mjs` signs a token with the same claims, using only `node:crypto`. It reads `JWT_SECRET` from the environment or from the `.env` at the root.

```sh
node scripts/dev-token.mjs manufacturer_admin admin@example.com
node scripts/dev-token.mjs dealer_admin operatore@example.com <dealerId>
node scripts/dev-token.mjs owner mario.rossi@example.com
```

It prints the token, valid for 8 hours, to use as `Authorization: Bearer <token>`.
