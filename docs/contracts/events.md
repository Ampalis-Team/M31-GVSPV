# Event contracts

Services talk to each other through NATS JetStream. This document defines
streams, consumers and the payload of every event.

## 1. Streams and consumers

### Streams

| Stream      | Subjects           | Retention            | Storage       | Notes            |
|-------------|---------------------|-----------------------|----------------|------------------|
| `EVENTS`    | `dealer.invited`, `owner.invited`, `vehicle.sold`, `appointment.confirmed`, `appointment.completed`, `campaign.activated` | limits | storage: file | business events |
| `TELEMETRY` | `telemetry.>`  | limits, max_age: 1h | storage: file | vehicle signals  |

Whoever publishes or consumes creates the stream at startup if it is missing.

Every service that uses `EVENTS` has the whole list of subjects in its code, also
the ones it does not use. At startup it creates the stream, or brings an older
one to the same list:

```ts
await jsm.streams
  .add(STREAM)
  .catch(() => jsm.streams.update(STREAM.name, { subjects: STREAM.subjects }));
```

With different lists, two services that start together can remove each other's
subjects, or one of them stops with `stream name already in use`. A new subject is
added here first, then to the list of every service. Publishing on a subject that
the stream does not have fails with a misleading `jetstream is not enabled`.

### Durable consumers

| Consumer                | Stream      | Subject        | Service  | Ack      |
|-------------------------|-------------|----------------|----------|----------|
| `identity-vehicle-sold` | `EVENTS`    | `vehicle.sold` | identity | explicit |
| `vehicles-telemetry`    | `TELEMETRY` | `telemetry.>`  | vehicles | explicit |
| `notifications-events`  | `EVENTS`    | `vehicle.sold`, `appointment.confirmed`, `appointment.completed`, `campaign.activated` | notifications | explicit |

`notifications` has one consumer for all its subjects (`filter_subjects`) and
handles one event at a time (`max_ack_pending: 1`), so the events arrive in the
order of the stream even when one of them fails and is sent again. The order
matters: `notifications` has to know who owns a vehicle before the campaign that
involves it. At its first start it also receives the sales already made.

An event that can never be handled, for example without a required field, is
discarded with its reason in the log: sending it again would block the next ones.

## 2. Event payloads

### Common fields

| Field        | Type          | Description                                   |
|--------------|---------------|-----------------------------------------------|
| `eventId`    | UUID          | Also sent as the `Nats-Msg-Id` header, to avoid duplicates |
| `occurredAt` | ISO 8601 date | When the event happened                       |

An event carries all the data its consumers need: it comes without the token of a
user, so they cannot ask the other services for the rest (see `api.md`).

### `vehicle.sold`

Published by: vehicles.
Consumed by: identity, which creates the account of the owner, and notifications,
which keeps the email of the owner of each vehicle for the recall campaigns.

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "vin": "...",
  "dealerId": "...",
  "owner": { "firstName": "...", "lastName": "...", "email": "...", "phone": "..." }
}
```

### `dealer.invited`

Published by: identity.
Consumed by: nobody in the PoC, where identity logs the invitation link as a
simulated email and the demo reads it from there.

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "dealerId": "...",
  "dealerName": "...",
  "email": "...",
  "invitationUrl": "...",
  "expiresAt": "..."
}
```

### `owner.invited`

Published by: identity.
Consumed by: nobody in the PoC, where identity logs the invitation link as a
simulated email and the demo reads it from there.

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "vin": "...",
  "email": "...",
  "invitationUrl": "...",
  "expiresAt": "..."
}
```

### `appointment.confirmed`

Published by: appointments, when an owner books a slot.
Consumed by: notifications.

```json
{
  "eventId": "...",
  "occurredAt": "2027-01-08T10:00:00Z",
  "appointmentId": "...",
  "dealerId": "...",
  "dealerName": "...",
  "vin": "...",
  "model": "...",
  "owner": { "firstName": "...", "lastName": "...", "email": "..." },
  "serviceJobType": "scheduled_service",
  "startsAt": "2027-01-12T08:00:00Z"
}
```

`occurredAt` is when the owner booked, `startsAt` is when the appointment begins.
The values of `serviceJobType` are in `api.md`. The phone of the owner is left out
because no consumer needs it.

### `appointment.completed`

Published by: appointments, when the dealer records that the job is done.
Consumed by: notifications.

Same fields as `appointment.confirmed`; `occurredAt` is when the job was recorded.

### `campaign.activated`

Published by: recalls, when the manufacturer starts a campaign.
Consumed by: notifications.

```json
{
  "eventId": "...",
  "occurredAt": "2027-01-08T10:00:00Z",
  "campaignId": "...",
  "description": "...",
  "types": ["mechanical_defect"],
  "endDate": "2027-06-30",
  "vehicles": [{ "vin": "...", "dealerId": "..." }]
}
```

`types` has one or more values, listed in `api.md`. `endDate` is a day, or `null`
when the campaign has no end. `vehicles` has every vehicle involved, also the ones
not sold yet; `dealerId` is `null` for a vehicle not assigned to a dealer.

There is no data of the owners, on purpose: `recalls` finds the vehicles with the
token of the manufacturer, which must not see them (requirement RS-06).
`notifications` takes the owner of a VIN from `vehicle.sold`.

One event for the whole campaign is enough for the PoC. NATS refuses messages over
1 MB, so a campaign with more than about ten thousand vehicles would need more.

### From events to notifications

| Event                   | Who receives a notification            | Simulated email |
|-------------------------|----------------------------------------|-----------------|
| `vehicle.sold`          | nobody                                 | no              |
| `appointment.confirmed` | the owner and the dealer               | no              |
| `appointment.completed` | the owner                              | no              |
| `campaign.activated`    | the owner of each vehicle already sold | yes, a line in the log of notifications |

An owner is identified by `email` and a dealer by `dealerId`, which is the
`organizationId` in the token of its users.

The same event can arrive twice. A notification is unique for `eventId`, recipient
and `vin`, so the second time nothing is saved and no email is sent. `eventId` alone
is not enough: one campaign creates a notification for each vehicle.

## 3. Telemetry

Published by: simulator. Consumed by: vehicles.

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "vin": "...",
  "measuredAt": "2026-12-20T10:00:00Z",
  "signals": { "<VSS path>": <value> }
}
```

`occurredAt` is when the event was published (sent on the wire); 
`measuredAt` is when the signal was actually read on the vehicle. 
The two can differ, and `measuredAt` is what is used to flag telemetry as "Not updated" once it is
older than 7 days.

`vin` has 17 characters: capital letters and digits, without I, O and Q (ISO 3779).

`signals` is a map from VSS path to its raw measured value. Only the keys
applicable to the vehicle's trim profile (H1–H3 for hybrids, E1–E3 for
electrics) are present: not every vehicle sends every signal. Values are raw
(e.g. metres, kPa); conversion to display units (km, bar) happens only in the
answer of `vehicles` to the owner, never in this payload. Example:

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "vin": "...",
  "measuredAt": "2026-12-20T09:59:58Z",
  "signals": {
    "Vehicle.TraveledDistance": 29350000,
    "Vehicle.Speed": 112,
    "Vehicle.Powertrain.Range": 184000,
    "Vehicle.Chassis.Axle.Row1.Wheel.Left.Tire.Pressure": 230
  }
}
```

### Allowed VSS paths

| Path                                                              | Unit     |
|--------------------------------------------------------------------|----------|
| `Vehicle.TraveledDistance`                                          | m       |
| `Vehicle.Speed`                                                     | km/h     |
| `Vehicle.Powertrain.Range`                                          | m       |
| `Vehicle.Exterior.AirTemperature`                                   | °C       |
| `Vehicle.Powertrain.TractionBattery.StateOfCharge.Displayed`        | %        |
| `Vehicle.Powertrain.TractionBattery.Charging.IsCharging`            | bool     |
| `Vehicle.Powertrain.TractionBattery.StateOfHealth`                  | %        |
| `Vehicle.Powertrain.TractionBattery.NetCapacity`                    | kWh      |
| `Vehicle.Powertrain.FuelSystem.RelativeLevel`                       | %        |
| `Vehicle.Powertrain.FuelSystem.AverageConsumption`                  | l/100km  |
| `Vehicle.Powertrain.CombustionEngine.EngineCoolant.Temperature`     | °C       |
| `Vehicle.Chassis.Axle.{Row1,Row2}.Wheel.{Left,Right}.Tire.Pressure` | kPa (raw)|
| `Vehicle.Chassis.Axle.{Row1,Row2}.Wheel.{Left,Right}.Tire.IsPressureLow` | bool |
