import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// The fields of GET /trims/{id} that vehicles uses.
export interface Trim {
  name: string;
  signals: string[];
  variant: { name: string; model: { name: string } };
}

@Injectable()
export class CatalogService {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.getOrThrow<string>('CATALOG_URL');
  }

  async checkTrim(id: string, authorization: string): Promise<void> {
    const response = await this.fetchTrim(id, authorization);
    if (response.status === 404)
      throw new BadRequestException(['trimId does not exist in catalog']);
    if (!response.ok)
      throw new BadGatewayException('Unexpected answer from catalog');
  }

  // The trim was checked when the vehicle was registered, so here a 404 is an
  // error of catalog, not of the user.
  async getTrim(id: string, authorization: string): Promise<Trim> {
    const response = await this.fetchTrim(id, authorization);
    if (!response.ok)
      throw new BadGatewayException('Unexpected answer from catalog');
    return (await response.json()) as Trim;
  }

  // authorization is the header of the request being served: catalog verifies
  // the same user.
  private async fetchTrim(
    id: string,
    authorization: string,
  ): Promise<Response> {
    try {
      return await fetch(`${this.url}/trims/${id}`, {
        headers: { authorization },
        // Without a limit, a blocked catalog would block this request too.
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new BadGatewayException('Catalog is not available');
    }
  }
}
