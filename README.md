# M31-GVSPV

Vehicle management and after-sales services platform (capitolato C4, proposed by M31 S.r.l.), developed by Ampalis Team for the Software Engineering course of the University of Padua, academic year 2026/2027.

The project documentation, with the rules of this repository (Norme di Progetto), is published at https://ampalis-team.github.io/documentazione/.

## Getting started

Requirements: Docker with Docker Compose 2.20 or later, and Node.js 20.12 or later for the command that generates `JWT_SECRET` and for `scripts/dev-token.mjs`.

1. Copy `.env.example` to `.env`, choose a password and set `JWT_SECRET` to a long random value, for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Start the infrastructure: `docker compose up -d`.
3. Check it: `docker compose ps` shows `postgres` and `nats` as `healthy`, and http://localhost:8222/jsz shows JetStream enabled.
4. Stop it with `docker compose down`; add `-v` to delete the data as well.

PostgreSQL has one database per service, created at the first start by `infra/postgres/init/01-create-databases.sql`.

### Compose layout

`docker-compose.yml` defines the shared infrastructure (PostgreSQL and NATS) and includes the `compose.yaml` in the folder of each service: `services/identity`, `services/catalog`, `services/vehicles`, `services/notifications`, `simulator` and `infra/nginx`. Each one defines only the services of its folder, so work on different services does not touch the same file; paths in it, such as `build: .`, are relative to its folder. A folder whose service is not written yet has a `compose.yaml` with `services: {}`.

Every command runs from the root, for example `docker compose up -d --build identity` or `docker compose logs -f identity`.

### Addresses

Nginx (`infra/nginx`) is the single entry point, on http://localhost:8080: it removes `/api/<service>` from the path and forwards the rest to the service, for example `POST http://localhost:8080/api/identity/auth/login`. The ports of the single services stay open for direct tests.

| Service | Through Nginx | OpenAPI page | Direct port |
| --- | --- | --- | --- |
| `identity` | http://localhost:8080/api/identity/ | http://localhost:8080/api/identity/docs | 3001 |
| `catalog` | http://localhost:8080/api/catalog/ | http://localhost:8080/api/catalog/docs | 3002 |
| `vehicles` | http://localhost:8080/api/vehicles/ | http://localhost:8080/api/vehicles/docs | 3003 |
| `notifications` | http://localhost:8080/api/notifications/ | http://localhost:8080/api/notifications/docs | 3006 |

## Conventions

- Code, names, comments, commit messages and pull requests are in English; issues, reviews and documents are in Italian.
- Commit messages follow Conventional Commits: `type(scope): description`, with the issue on the last line (`Refs #N`).
- Every change starts from an updated `main` on a `type/name-N` branch and returns to `main` through a pull request approved by two reviewers.
- The title of a pull request is the message of its main commit, without the issue. The description has `Closes #N`, a `Summary` of what changes and `How to test` it, as proposed by the template.

## PoC structure

The Proof of Concept shows that the chosen technologies work together on the four flows approved by M31 S.r.l. on 2026-12-09. Its code is throwaway: it has no tests and is not the base of the MVP.

### Services

| Folder | Technology | Responsibility | Database |
| --- | --- | --- | --- |
| `services/identity` | Nest.js | Users, organizations (the manufacturer and its dealers) and roles; login with JWT; invitations of dealer administrators and owners | `identity` |
| `services/catalog` | Nest.js | Models, variants and trims, with their signal profiles | `catalog` |
| `services/vehicles` | Nest.js | Vehicles, their assignment to dealers, sales and owners; latest telemetry of each vehicle | `vehicles` |
| `services/appointments` | Nest.js | Availability slots and appointments | `appointments` |
| `services/recalls` | Nest.js | Recall campaigns and the vehicles they involve | `recalls` |
| `services/notifications` | Node.js | Notifications created from events, with simulated emails | `notifications` |
| `simulator` | Go | Telemetry of the vehicles, in the format agreed with M31 S.r.l. | none |

Nginx (`infra/nginx`) is the single entry point: `/api/<service>/` goes to that service. Each service publishes its API description with OpenAPI.

### Communication

- Synchronous: REST with JSON, when a service needs an answer at once. For example, `appointments` asks `vehicles` whether the vehicle belongs to the owner, and `recalls` asks `vehicles` for the vehicles that match a campaign.
- Asynchronous: events on NATS JetStream, when other services react later. Streams: `EVENTS` for domain events and `TELEMETRY`, with a short retention, for telemetry.

| Subject | Published by | Consumed by |
| --- | --- | --- |
| `dealer.invited` | `identity` | nobody in the PoC: `identity` writes the link in its log |
| `vehicle.sold` | `vehicles` | `identity`, which creates the owner account, and `notifications`, which keeps the owner of each vehicle |
| `owner.invited` | `identity` | nobody in the PoC: `identity` writes the link in its log |
| `appointment.confirmed`, `appointment.completed` | `appointments` | `notifications` |
| `campaign.activated` | `recalls` | `notifications` |
| `telemetry.<vin>` | `simulator` | `vehicles` |

### Names

Domain names in the code are the English terms of the Glossario, part Dominio del prodotto, for example `Manufacturer`, `Dealer`, `Vehicle`, `Variant`, `Trim`, `Appointment`, `AvailabilitySlot` and `RecallCampaign`, written with the conventions of each language.
