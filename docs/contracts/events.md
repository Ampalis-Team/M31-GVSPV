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