import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CatalogService {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.getOrThrow<string>('CATALOG_URL');
  }

  // authorization is the header of the request being served: catalog verifies
  // the same user.
  async checkTrim(id: string, authorization: string): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.url}/trims/${id}`, {
        headers: { authorization },
        // Without a limit, a blocked catalog would block this request too.
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new BadGatewayException('Catalog is not available');
    }
    if (response.status === 404)
      throw new BadRequestException(['trimId does not exist in catalog']);
    if (!response.ok)
      throw new BadGatewayException('Unexpected answer from catalog');
  }
}
