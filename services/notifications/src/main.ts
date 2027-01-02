import { createServer } from 'node:http';
import { loadConfig } from './config';
import { connectDatabase } from './db';
import { handleDocsRequest } from './docs';
import { connectEvents } from './events';
import { HttpError, sendError } from './http';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const pool = await connectDatabase(config.databaseUrl);
  console.log('Connected to PostgreSQL');

  const events = await connectEvents(config.natsUrl);
  console.log('Connected to NATS JetStream');

  const server = createServer((req, res) => {
    void (async () => {
      try {
        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
        if (await handleDocsRequest(req, res, pathname)) {
          return;
        }
        throw new HttpError(
          404,
          'Not Found',
          `Cannot ${req.method} ${pathname}`,
        );
      } catch (err) {
        if (!(err instanceof HttpError)) {
          console.error('Unhandled request error:', err);
        }
        if (!res.headersSent) {
          sendError(res, err);
        } else {
          res.end();
        }
      }
    })();
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, () => resolve());
  });
  console.log(`notifications listening on port ${config.port}`);

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down`);
    void (async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await events.close();
      await pool.end();
    })();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap().catch((err: unknown) => {
  console.error('Failed to start notifications:', err);
  process.exit(1);
});
