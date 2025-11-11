const PUMP_FUN_FOR_YOU_URL =
  "https://frontend-api-v3.pump.fun/coins/for-you?offset=0&limit=48&includeNsfw=false";
const PUMP_FUN_RUNNERS_URL = "https://pump.fun/api/runners";
const POLL_INTERVAL_MS = 30_000;
export const PUMP_FUN_SOURCE_URL = PUMP_FUN_FOR_YOU_URL;
export const PUMP_FUN_FOR_YOU_SOURCE_URL = PUMP_FUN_FOR_YOU_URL;
export const PUMP_FUN_RUNNERS_SOURCE_URL = PUMP_FUN_RUNNERS_URL;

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

interface PumpFunCache {
  forYou: PumpFunListing[];
  runners: PumpFunListing[];
  lastUpdated: {
    forYou: Date | null;
    runners: Date | null;
  };
  lastError: {
    forYou?: string;
    runners?: string;
  };
  pollHandle: NodeJS.Timeout | null;
}

const cache: PumpFunCache = {
  forYou: [],
  runners: [],
  lastUpdated: {
    forYou: null,
    runners: null,
  },
  lastError: {},
  pollHandle: null,
};

function sanitizeListing(
  raw: any,
  options?: { runnerHeadline?: string | null }
): PumpFunListing | null {
  if (!raw?.mint || !raw?.name) {
    return null;
  }

  const {
    image_uri,
    metadata_uri,
    banner_uri,
    video_uri,
    __typename,
    ...rest
  } = raw;

  return {
    mint: rest.mint,
    name: rest.name,
    symbol: rest.symbol,
    description: rest.description ?? null,
    twitter: rest.twitter ?? null,
    telegram: rest.telegram ?? null,
    website: rest.website ?? null,
    creator: rest.creator,
    bondingCurve: rest.bonding_curve,
    associatedBondingCurve: rest.associated_bonding_curve,
    createdTimestamp: rest.created_timestamp,
    kingOfTheHillTimestamp: rest.king_of_the_hill_timestamp ?? null,
    replyCount: rest.reply_count ?? 0,
    lastReply: rest.last_reply ?? null,
    totalSupply: Number(rest.total_supply ?? 0),
    virtualSolReserves: Number(rest.virtual_sol_reserves ?? 0),
    virtualTokenReserves: Number(rest.virtual_token_reserves ?? 0),
    marketCap: Number(rest.market_cap ?? 0),
    usdMarketCap: Number(rest.usd_market_cap ?? 0),
    isCurrentlyLive: Boolean(rest.is_currently_live),
    complete: Boolean(rest.complete),
    nsfw: Boolean(rest.nsfw),
    raydiumPool: rest.raydium_pool ?? null,
    marketId: rest.market_id ?? null,
    mayhemState: rest.mayhem_state ?? null,
    numParticipants: rest.num_participants ?? null,
    thumbnail: rest.thumbnail ?? null,
    runnerHeadline: options?.runnerHeadline ?? null,
  };
}

export function getPumpFunListings() {
  return {
    listings: cache.forYou,
    lastUpdated: cache.lastUpdated.forYou,
    lastError: cache.lastError.forYou,
  };
}

export function getPumpFunRunners() {
  return {
    listings: cache.runners,
    lastUpdated: cache.lastUpdated.runners,
    lastError: cache.lastError.runners,
  };
}

async function fetchPumpFunForYou(): Promise<void> {
  try {
    const response = await fetch(PUMP_FUN_FOR_YOU_URL, {
      headers: {
        "User-Agent": "mallory-bot/1.0",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Pump.fun request failed: ${response.status}`);
    }

    const data = (await response.json()) as any[];
    if (!Array.isArray(data)) {
      throw new Error("Unexpected pump.fun payload");
    }

    const sanitized = data
      .map((rawEntry) => sanitizeListing(rawEntry))
      .filter((coin): coin is PumpFunListing => Boolean(coin));

    cache.forYou = sanitized;
    cache.lastUpdated.forYou = new Date();
    cache.lastError.forYou = undefined;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown pump.fun error";
    cache.lastError.forYou = message;
    console.error("[pump.fun] Failed to refresh for-you listings:", error);
  }
}

async function fetchPumpFunRunners(): Promise<void> {
  try {
    const response = await fetch(PUMP_FUN_RUNNERS_URL, {
      headers: {
        "User-Agent": "mallory-bot/1.0",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Pump.fun runners request failed: ${response.status}`);
    }

    const data = (await response.json()) as any[];
    if (!Array.isArray(data)) {
      throw new Error("Unexpected pump.fun runners payload");
    }

    const sanitized = data
      .map((entry) => {
        const headline = entry?.description ?? null;
        return sanitizeListing(entry?.coin, { runnerHeadline: headline });
      })
      .filter((coin): coin is PumpFunListing => Boolean(coin));

    cache.runners = sanitized;
    cache.lastUpdated.runners = new Date();
    cache.lastError.runners = undefined;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown pump.fun runners error";
    cache.lastError.runners = message;
    console.error("[pump.fun] Failed to refresh runners listings:", error);
  }
}

export function startPumpFunPolling() {
  if (cache.pollHandle) {
    return;
  }

  void fetchPumpFunForYou();
  void fetchPumpFunRunners();

  cache.pollHandle = setInterval(() => {
    void fetchPumpFunForYou();
    void fetchPumpFunRunners();
  }, POLL_INTERVAL_MS);
}

export function stopPumpFunPolling() {
  if (cache.pollHandle) {
    clearInterval(cache.pollHandle);
    cache.pollHandle = null;
  }
}

