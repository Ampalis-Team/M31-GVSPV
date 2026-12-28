# Demo of the PoC

Each script sends the requests of one flow through the gateway, in order, and stops if an answer is not the expected one. Before each request it waits for Enter, so there is time to explain it; with `--no-pause` it runs to the end.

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

The vehicle is the hybrid of the simulator, so from step 7 on `vehicles` saves its telemetry. The log of `vehicles` keeps saying that `AMPGVSPV000000002` is not registered: it is the other simulated vehicle, which this flow does not use.

## Start again

The flow runs once on the same data, because a VIN and an email can be registered only once. To repeat it, delete the data and start again:

```sh
docker compose down -v
docker compose up -d --build
```

`down -v` deletes the databases and the events of every service.
