import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  JetStreamApiCodes,
  JetStreamApiError,
  JetStreamClient,
  JetStreamManager,
  RetentionPolicy,
  StorageType,
  jetstream,
  jetstreamManager,
} from '@nats-io/jetstream';
import { NatsConnection, connect } from '@nats-io/transport-node';
import { randomUUID } from 'node:crypto';

// Stream of the domain events, with the configuration of docs/contracts/events.md.
const EVENTS_STREAM = {
  name: 'EVENTS',
  subjects: ['dealer.invited', 'owner.invited', 'vehicle.sold'],
  retention: RetentionPolicy.Limits,
  storage: StorageType.File,
};

@Injectable()
export class EventsService implements OnModuleInit, OnApplicationShutdown {
  private nc: NatsConnection;
  private js: JetStreamClient;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.nc = await connect({
      servers: this.config.getOrThrow<string>('NATS_URL'),
      name: 'identity',
      // Keep trying if NATS restarts while identity is running.
      maxReconnectAttempts: -1,
    });
    await this.ensureStream(await jetstreamManager(this.nc));
    this.js = jetstream(this.nc);
  }

  async publish(subject: string, data: object): Promise<void> {
    const eventId = randomUUID();
    // eventId is also the Nats-Msg-Id: JetStream drops a copy sent again
    // within its duplicate window.
    await this.js.publish(
      subject,
      JSON.stringify({
        eventId,
        occurredAt: new Date().toISOString(),
        ...data,
      }),
      { msgID: eventId },
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.nc?.drain();
  }

  // Whoever publishes or consumes creates the stream if it is missing.
  private async ensureStream(jsm: JetStreamManager): Promise<void> {
    try {
      await jsm.streams.info(EVENTS_STREAM.name);
      return;
    } catch (error) {
      const missing =
        error instanceof JetStreamApiError &&
        error.code === JetStreamApiCodes.StreamNotFound;
      if (!missing) throw error;
    }
    try {
      await jsm.streams.add(EVENTS_STREAM);
    } catch (error) {
      // Another service may have created it in the meantime: then it exists now.
      await jsm.streams.info(EVENTS_STREAM.name).catch(() => {
        throw error;
      });
    }
  }
}
