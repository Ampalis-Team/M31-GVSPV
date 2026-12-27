import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AckPolicy,
  ConsumerMessages,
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

// Pause before an event that failed is delivered again.
const RETRY_DELAY_MS = 5000;

@Injectable()
export class EventsService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(EventsService.name);
  private nc: NatsConnection;
  private jsm: JetStreamManager;
  private js: JetStreamClient;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.nc = await connect({
      servers: this.config.getOrThrow<string>('NATS_URL'),
      name: 'identity',
      // Keep trying if NATS restarts while identity is running.
      maxReconnectAttempts: -1,
    });
    this.jsm = await jetstreamManager(this.nc);
    await this.ensureStream();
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

  // The durable consumer remembers its position: events sent while identity is
  // down arrive at the next start. Without an ack an event is delivered again,
  // so the handler must accept the same event twice.
  async consume<T>(
    durable: string,
    subject: string,
    handler: (event: T) => Promise<void>,
  ): Promise<void> {
    await this.jsm.consumers.add(EVENTS_STREAM.name, {
      durable_name: durable,
      filter_subject: subject,
      ack_policy: AckPolicy.Explicit,
    });
    const consumer = await this.js.consumers.get(EVENTS_STREAM.name, durable);
    const messages = await consumer.consume();
    // Not awaited: it goes on until the shutdown.
    this.handleAll(messages, handler).catch((error) =>
      this.logger.error(`Consumer ${durable} stopped: ${String(error)}`),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.nc?.drain();
  }

  private async handleAll<T>(
    messages: ConsumerMessages,
    handler: (event: T) => Promise<void>,
  ): Promise<void> {
    for await (const message of messages) {
      let event: T;
      try {
        event = message.json<T>();
      } catch {
        // Not JSON: it would fail every time, so it is not delivered again.
        this.logger.error(`Discarded an invalid event on ${message.subject}`);
        message.term();
        continue;
      }
      try {
        await handler(event);
        message.ack();
      } catch (error) {
        this.logger.error(
          `Event on ${message.subject} failed: ${String(error)}`,
        );
        message.nak(RETRY_DELAY_MS);
      }
    }
  }

  // Whoever publishes or consumes creates the stream if it is missing.
  private async ensureStream(): Promise<void> {
    try {
      await this.jsm.streams.info(EVENTS_STREAM.name);
      return;
    } catch (error) {
      const missing =
        error instanceof JetStreamApiError &&
        error.code === JetStreamApiCodes.StreamNotFound;
      if (!missing) throw error;
    }
    try {
      await this.jsm.streams.add(EVENTS_STREAM);
    } catch (error) {
      // Another service may have created it in the meantime: then it exists now.
      await this.jsm.streams.info(EVENTS_STREAM.name).catch(() => {
        throw error;
      });
    }
  }
}
