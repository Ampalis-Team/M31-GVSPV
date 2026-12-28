import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  JetStreamClient,
  RetentionPolicy,
  StorageType,
  jetstream,
  jetstreamManager,
} from '@nats-io/jetstream';
import { NatsConnection, connect } from '@nats-io/transport-node';
import { randomUUID } from 'node:crypto';

// Stream of docs/contracts/events.md, the same that identity uses.
const STREAM = {
  name: 'EVENTS',
  subjects: ['dealer.invited', 'owner.invited', 'vehicle.sold'],
  retention: RetentionPolicy.Limits,
  storage: StorageType.File,
};

@Injectable()
export class EventsService implements OnModuleInit, OnModuleDestroy {
  private nc: NatsConnection;
  private js: JetStreamClient;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.nc = await connect({
      servers: this.config.getOrThrow<string>('NATS_URL'),
      name: 'vehicles-events',
      // Keep trying if NATS restarts while vehicles is running.
      maxReconnectAttempts: -1,
    });
    const jsm = await jetstreamManager(this.nc);
    // Whoever publishes or consumes creates the stream if it is missing.
    await jsm.streams.info(STREAM.name).catch(() => jsm.streams.add(STREAM));
    this.js = jetstream(this.nc);
  }

  async onModuleDestroy(): Promise<void> {
    await this.nc?.drain();
  }

  // It ends only when JetStream has stored the event, otherwise it throws.
  async publish(
    subject: string,
    occurredAt: Date,
    data: object,
  ): Promise<void> {
    const eventId = randomUUID();
    await this.js.publish(
      subject,
      JSON.stringify({ eventId, occurredAt, ...data }),
      // Sent as Nats-Msg-Id: JetStream drops a second copy of the same event.
      { msgID: eventId },
    );
  }
}
