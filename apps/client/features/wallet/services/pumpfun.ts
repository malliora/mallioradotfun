import { generateAPIUrl, storage } from '@/lib';

export interface PumpFunListing {
  mint: string;
  name: string;
  symbol: string;
  description?: string | null;
  twitter?: string | null;
  telegram?: string | null;
  website?: string | null;
  creator: string;
  bondingCurve: string;
  associatedBondingCurve: string;
  createdTimestamp: number;
  kingOfTheHillTimestamp?: number | null;
  replyCount?: number;
  lastReply?: number | null;
  totalSupply: number;
  virtualSolReserves: number;
  virtualTokenReserves: number;
  marketCap: number;
  usdMarketCap: number;
  isCurrentlyLive: boolean;
  complete: boolean;
  nsfw: boolean;
  raydiumPool?: string | null;
  marketId?: string | null;
  mayhemState?: string | null;
  numParticipants?: number | null;
  thumbnail?: string | null;
  runnerHeadline?: string | null;
}

export interface PumpFunListingsPayload {
  success: boolean;
  data: {
    forYou: PumpFunListingsDataset;
    runners: PumpFunListingsDataset;
  };
}

export interface PumpFunListingsDataset {
  listings: PumpFunListing[];
  lastUpdated: string | null;
  lastError: string | null;
  source: string;
  totalAvailable: number;
}

class PumpFunService {
  private readonly endpoint = generateAPIUrl('/api/pumpfun/listings');

  private async getAuthToken(): Promise<string> {
    const { SECURE_STORAGE_KEYS } = await import('@/lib/storage/keys');
    const token = await storage.persistent.getItem(SECURE_STORAGE_KEYS.AUTH_TOKEN);

    if (!token) {
      throw new Error('No auth token available. Please sign in again.');
    }

    return token;
  }

  async fetchListings(limit = 6): Promise<PumpFunListingsPayload> {
    const token = await this.getAuthToken();

    const url = new URL(this.endpoint);
    url.searchParams.set('limit', String(limit));

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        errorText || `Failed to fetch pump.fun listings (status ${response.status})`
      );
    }

    const data = (await response.json()) as PumpFunListingsPayload;
    return data;
  }
}

export const pumpFunService = new PumpFunService();

