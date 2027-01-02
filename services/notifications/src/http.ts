import { ServerResponse } from 'node:http';

// Error body matches the default format of Nest.js (docs/contracts/api.md).
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly error: string,
    message: string | string[] = error,
  ) {
    super(Array.isArray(message) ? message.join(', ') : message);
    this.errorMessage = message;
  }

  public readonly errorMessage: string | string[];
}

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

export function sendError(res: ServerResponse, err: unknown): void {
  if (err instanceof HttpError) {
    sendJson(res, err.statusCode, {
      statusCode: err.statusCode,
      message: err.errorMessage,
      error: err.error,
    });
    return;
  }
  sendJson(res, 500, {
    statusCode: 500,
    message: 'Internal server error',
    error: 'Internal Server Error',
  });
}
