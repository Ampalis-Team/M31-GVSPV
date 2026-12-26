import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiGoneResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AcceptInvitationDto } from './accept-invitation.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  // No JwtGuard: the user has no password yet, the token of the link is the proof.
  @Post(':token/accept')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Account activated' })
  @ApiNotFoundResponse({ description: 'The invitation does not exist' })
  @ApiGoneResponse({ description: 'The invitation is expired or already used' })
  accept(
    @Param('token') token: string,
    @Body() dto: AcceptInvitationDto,
  ): Promise<void> {
    return this.invitations.accept(token, dto.password);
  }
}
