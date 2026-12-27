import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class IdentityService {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.getOrThrow<string>('IDENTITY_URL');
  }

  // authorization is the header of the request being served: identity verifies
  // the same user.
  async checkDealer(id: string, authorization: string): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.url}/dealers/${id}`, {
        headers: { authorization },
        // Without a limit, a blocked identity would block this request too.
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new BadGatewayException('Identity is not available');
    }
    if (response.status === 404)
      throw new BadRequestException(['dealerId does not exist in identity']);
    if (!response.ok)
      throw new BadGatewayException('Unexpected answer from identity');
  }
}
