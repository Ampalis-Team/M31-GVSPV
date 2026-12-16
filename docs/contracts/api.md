# API contracts

This document defines how the services of the PoC authenticate requests and the conventions of their REST APIs. Events on NATS JetStream are defined in `events.md`.

## 1. Authentication

### Token

- A JWT signed with HS256 using `JWT_SECRET`, set in the `.env` at the root of the repository and the same for every service.
- `identity` issues it at login; the other services only verify it.
- Clients send it in the header `Authorization: Bearer <token>`.
- It lasts 8 hours. The PoC has no refresh token: after it expires the user logs in again.

### Claims

| Claim | Type | Description |
| --- | --- | --- |
| `sub` | UUID | Id of the user in `identity` |
| `email` | string | Email of the user |
| `role` | string | `manufacturer_admin`, `dealer_admin` or `owner` |
| `organizationId` | UUID | The dealer the user works for; present only for `dealer_admin` |
| `iat` | number | Issue time, in seconds since the epoch |
| `exp` | number | Expiry time, in seconds since the epoch |

Example payload:

```json
{
  "sub": "5b1f8f8e-2f4a-4c55-9a8e-6f0c1d2e3a4b",
  "email": "operatore@example.com",
  "role": "dealer_admin",
  "organizationId": "0d6c2f3e-8b7a-4e1f-9c2d-3a4b5c6d7e8f",
  "iat": 1797760800,
  "exp": 1797789600
}
```

### Roles

| Role | What it can do in the PoC |
| --- | --- |
| `manufacturer_admin` | Change the catalog, register vehicles and dealers, assign vehicles to dealers |
| `dealer_admin` | Register owners and sales of the vehicles assigned to its dealer (in the PoC the first administrator of a dealer does this as well) |
| `owner` | Read its own vehicles and their latest data |

### How services verify the token

Each service has its own guard of a few lines, without a shared library:

1. It reads the `Authorization` header; without a bearer token it answers `401`.
2. It verifies the signature, accepting only HS256, and the expiry with `JWT_SECRET`; if either fails it answers `401`.
3. It puts the claims on `request.user`.
4. A `@Roles(...)` decorator lists the roles allowed on an endpoint; any other role gets `403`.
5. The service limits the data to the user: a `dealer_admin` works only on its `organizationId`, an `owner` only on what belongs to its `email`.

Example with `@nestjs/jwt`:

```ts
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      request.user = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException();
    }
    const roles = this.reflector.get<string[]>(ROLES, context.getHandler());
    if (roles && !roles.includes(request.user.role)) throw new ForbiddenException();
    return true;
  }
}
```
