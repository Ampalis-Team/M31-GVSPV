# Demo of the PoC

Each script sends the requests of one flow through the gateway, in order, and stops if an answer is not the expected one. Before each request it waits for Enter, so there is time to explain it; with `--no-pause` it runs to the end. Flow 2 continues on the data of flow 1.

## Before starting

1. Follow *Getting started* in the main `README.md`: `.env` needs `FIRST_ADMIN_EMAIL` and `FIRST_ADMIN_PASSWORD` too.
2. Start every service: `docker compose up -d --build`.
3. Check that `docker compose ps` shows them all as running and that http://localhost:8080/api/vehicles/docs opens.

## Flow 1: catalog and dealer network

```sh
node docs/demo/flow-1.mjs
```

| Step | What to show |
| --- | --- |
| 1. A new model without a token | Refused with `401`: every service verifies the token by itself |
| 2. Login | `identity` returns the JWT used by all the next requests |
| 3. Model | Only the manufacturer can change the catalog |
| 4. Variant | It already has the trim `Base`, with the signals common to every vehicle |
| 5. Trim | The chosen signals are the ones the owner will see; the common ones are added by `catalog` |
| 6. Dealer | `docker compose logs identity` shows the invitation of its first admin as a simulated email, and http://localhost:8222/jsz?streams=true shows the event in the `EVENTS` stream |
| 7. Vehicle | `vehicles` asks `catalog` whether the trim exists |
| 8. The same VIN again | Refused with `409` |
| 9. Assignment | `vehicles` asks `identity` whether the dealer exists; the answer now has the `dealerId` |

The vehicle is the hybrid of the simulator, so from step 7 on `vehicles` saves its telemetry. The log of `vehicles` keeps saying that `AMPGVSPV000000002` is not registered: it is the other simulated vehicle, which the demo does not use.

## Flow 2: sale and owner access

The simulator sends the data that the owner sees at the end. It starts with the other services; to check it, `docker compose logs simulator` shows `publishing 2 vehicles every 10 seconds`. If it is not running, start it with `docker compose up -d --build simulator`.

Run it after flow 1:

```sh
node docs/demo/flow-2.mjs
```

The script reads the links of the two invitations from the log of `identity`, where the PoC writes them in place of the emails. Do not rebuild or recreate `identity` between the two flows: its log would be lost, and the first link with it.

| Step | What to show |
| --- | --- |
| 1. The dealer admin accepts the invitation | It needs no token: the link is the proof, and it works only once |
| 2. Login of the dealer admin | The token now carries the dealer, so the next requests are limited to it |
| 3. Owner | Registered by the dealer, with the contacts |
| 4. Sale | `vehicles` publishes `vehicle.sold`; `identity` receives it and creates the account of the owner with an invitation |
| 5. The same sale again | Refused with `409` |
| 6. The owner accepts the invitation | The account was created by the event, not by a request |
| 7. Login of the owner | The same endpoint as the other users |
| 8. Vehicles of the owner | Only the ones of its email, with the VIN partly hidden and the names read from `catalog` |
| 9. Data of the vehicle | Only the signals of the trim chosen in flow 1, in km and bar, each with its date. The first data can take 10 seconds: the script waits for it |
| 10. The dealer admin asks for the vehicles of an owner | Refused with `403` |

## Start again

Each flow runs once on the same data, because a VIN and an email can be registered only once. To repeat the demo, delete the data and start again:

```sh
docker compose down -v
docker compose up -d --build
```

`down -v` deletes the databases and the events of every service.
