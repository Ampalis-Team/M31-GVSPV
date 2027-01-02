import { IncomingMessage } from 'node:http';
import jwt from 'jsonwebtoken';
import { HttpError } from './http';

export interface AuthUser {
  sub: string;
  email: string;
  role: string;
  organizationId?: string;
}

function isAuthUser(payload: unknown): payload is AuthUser {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }
  const candidate = payload as Record<string, unknown>;
  return (
    typeof candidate.sub === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.role === 'string' &&
    (candidate.organizationId === undefined ||
      typeof candidate.organizationId === 'string')
  );
}

// Same checks as JwtGuard in the Nest.js services (docs/contracts/api.md).
export function authenticate(
  req: IncomingMessage,
  jwtSecret: string,
  allowedRoles?: string[],
): AuthUser {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Unauthorized');
  }
  let payload: unknown;
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Unauthorized');
  }
  if (!isAuthUser(payload)) {
    throw new HttpError(401, 'Unauthorized');
  }
  if (allowedRoles && !allowedRoles.includes(payload.role)) {
    throw new HttpError(403, 'Forbidden');
  }
  return payload;
}
