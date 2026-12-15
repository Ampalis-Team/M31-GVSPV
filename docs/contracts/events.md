# Event contracts

Services talk to each other through NATS JetStream. This document defines
streams, consumers and the payload of every event.

## 1. Streams and consumers

### Streams

| Stream      | Subjects        | Retention | Notes                          |
|-------------|-----------------|-----------|--------------------------------|
| `EVENTS`    | `dealer.invited`, `owner.invited`, `vehicle.sold` | limits | business events |
| `TELEMETRY` | `telemetry.>`   | limits, max_age: 1h      | vehicle signals                |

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

### `vehicles.sold`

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

Published by: identity. Consumed by: identity. 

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

Published by: identity. Consumed by: identity.

```json
{
  "eventId": "...",
  "occurredAt": "2026-12-20T10:00:00Z",
  "relatedVin": "...",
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

`signals` is a map from VSS path to its raw measured value. Only the keys
applicable to the vehicle's trim profile (H1–H3 for hybrids, E1–E3 for
electrics) are present: not every vehicle sends every signal.

### Allowed VSS paths

| Path                                                              | Unit     |
|--------------------------------------------------------------------|----------|
| `Vehicle.TraveledDistance`                                          | km       |
| `Vehicle.Speed`                                                     | km/h     |
| `Vehicle.Powertrain.Range`                                          | km       |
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