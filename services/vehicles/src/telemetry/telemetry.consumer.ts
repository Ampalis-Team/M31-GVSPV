import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AckPolicy,
  ConsumerMessages,
  RetentionPolicy,
  StorageType,
  jetstream,
  jetstreamManager,
} from '@nats-io/jetstream';
import { NatsConnection, connect, nanos } from '@nats-io/transport-node';
import { TelemetryService } from './telemetry.service';

// Stream and consumer of docs/contracts/events.md.
const STREAM = {
  name: 'TELEMETRY',
  subjects: ['telemetry.>'],
  retention: RetentionPolicy.Limits,
  storage: StorageType.File,
  max_age: nanos(60 * 60 * 1000), // 1 hour
};
const CONSUMER = 'vehicles-telemetry';

@Injectable()
export class TelemetryConsumer
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(TelemetryConsumer.name);
  private nc: NatsConnection;

  constructor(
    private readonly config: ConfigService,
    private readonly telemetry: TelemetryService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.nc = await connect({
      servers: this.config.getOrThrow<string>('NATS_URL'),
      name: 'vehicles',
      // Keep trying if NATS restarts while vehicles is running.
      maxReconnectAttempts: -1,
    });
    const jsm = await jetstreamManager(this.nc);
    // Whoever publishes or consumes creates the stream if it is missing.
    await jsm.streams.info(STREAM.name).catch(() => jsm.streams.add(STREAM));
    await jsm.consumers.add(STREAM.name, {
      durable_name: CONSUMER,
      ack_policy: AckPolicy.Explicit,
    });
    const consumer = await jetstream(this.nc).consumers.get(
      STREAM.name,
      CONSUMER,
    );
    // Not awaited: the loop lasts as long as the service.
    void this.read(await consumer.consume());
  }

  async onModuleDestroy(): Promise<void> {
    await this.nc?.drain();
  }

  private async read(messages: ConsumerMessages): Promise<void> {
    for await (const message of messages) {
      try {
        await this.telemetry.save(message.string());
        message.ack();
      } catch (error) {
        // For example the database is down: JetStream sends it again in 5 seconds.
        this.logger.error('Telemetry not saved', error);
        message.nak(5000);
      }
    }
  }
}
