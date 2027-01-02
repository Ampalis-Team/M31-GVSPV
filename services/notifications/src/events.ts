import {
  JetStreamClient,
  JetStreamManager,
  RetentionPolicy,
  StorageType,
  jetstream,
  jetstreamManager,
} from '@nats-io/jetstream';
import { NatsConnection, connect } from '@nats-io/transport-node';

// Stream of docs/contracts/events.md. Every service has the whole list, also the
// subjects it does not use.
export const EVENTS_STREAM = {
  name: 'EVENTS',
  subjects: [
    'dealer.invited',
    'owner.invited',
    'vehicle.sold',
    'appointment.confirmed',
    'appointment.completed',
    'campaign.activated',
  ],
  retention: RetentionPolicy.Limits,
  storage: StorageType.File,
};

export interface EventsConnection {
  nc: NatsConnection;
  jsm: JetStreamManager;
  js: JetStreamClient;
  close(): Promise<void>;
}

export async function connectEvents(
  natsUrl: string,
): Promise<EventsConnection> {
  const nc = await connect({
    servers: natsUrl,
    name: 'notifications',
    // Keep trying if NATS restarts while notifications is running.
    maxReconnectAttempts: -1,
  });
  try {
    const jsm = await jetstreamManager(nc);
    // Creates the stream, or brings an older one to the same subjects.
    await jsm.streams.add(EVENTS_STREAM).catch(() =>
      jsm.streams.update(EVENTS_STREAM.name, {
        subjects: EVENTS_STREAM.subjects,
      }),
    );
    const js = jetstream(nc);
    return {
      nc,
      jsm,
      js,
      close: async () => {
        await nc.drain();
      },
    };
  } catch (err) {
    await nc.close();
    throw err;
  }
}
