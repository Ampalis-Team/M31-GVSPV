# Event contracts

Services talk to each other through NATS JetStream. This document defines
streams, consumers and the payload of every event.

## 1. Streams and consumers

### Streams

| Stream      | Subjects           | Retention            | Storage       | Notes            |
|-------------|---------------------|-----------------------|----------------|------------------|
| `EVENTS`    | `dealer.invited`, `owner.invited`, `vehicle.sold` | limits | storage: file | business events |
| `TELEMETRY` | `telemetry.>`  | limits, max_age: 1h | storage: file | vehicle signals  |

Whoever publishes or consumes creates the stream at startup if it is missing.

### Durable consumers

| Consumer                | Stream      | Subject        | Service  | Ack      |
|-------------------------|-------------|----------------|----------|----------|
| `identity-vehicle-sold` | `EVENTS`    | `vehicle.sold` | identity | explicit |
| `vehicles-telemetry`    | `TELEMETRY` | `telemetry.>`  | vehicles | explicit |

## 2. Event payloads

### Common fields

| Field        | Type          | Description                                   |
|--------------|---------------|-----------------------------------------------|
| `eventId`    | UUID          | Also sent as the `Nats-Msg-Id` header, to avoid duplicates |
| `occurredAt` | ISO 8601 date | When the event happened                       |

### `vehicle.sold`

Published by: vehicles. Consumed by: identity.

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
Consumer: notifications (not implemented yet, in the first two flows identity only logs the invitation link as a simulated email).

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
Consumer: notifications (not implemented yet, in the first two flows identity only logs the invitation link as a simulated email).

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
