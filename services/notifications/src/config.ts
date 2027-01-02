export interface AppConfig {
  port: number;
  databaseUrl: string;
  natsUrl: string;
  jwtSecret: string;
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT ?? '3000');
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PORT value: ${process.env.PORT}`);
  }
  return {
    port,
    databaseUrl: getRequiredEnv('DATABASE_URL'),
    natsUrl: getRequiredEnv('NATS_URL'),
    jwtSecret: getRequiredEnv('JWT_SECRET'),
  };
}
