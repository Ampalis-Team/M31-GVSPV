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