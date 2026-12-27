import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// Claims of the token, defined in docs/contracts/api.md.
export interface TokenUser {
  sub: string;
  email: string;
  role: string;
  // Present only for dealer_admin.
  organizationId?: string;
}

// The user that JwtGuard has put on the request.
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): TokenUser =>
    context.switchToHttp().getRequest().user,
);
