import { tool } from "ai";
import { z } from "zod";
import {
  getPumpFunListings,
  getPumpFunRunners,
  PUMP_FUN_SOURCE_URL,
  PUMP_FUN_RUNNERS_SOURCE_URL,
  type PumpFunListing,
} from "../../../lib/pumpFun";

const pumpFunListingSchema = z.object({
  mint: z.string(),
  name: z.string(),
  symbol: z.string(),
  description: z.string().nullable().optional(),
  twitter: z.string().nullable().optional(),
  telegram: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  creator: z.string(),
  bondingCurve: z.string(),
  associatedBondingCurve: z.string(),
  createdTimestamp: z.number(),
  kingOfTheHillTimestamp: z.number().nullable().optional(),
  replyCount: z.number().optional(),
  lastReply: z.number().nullable().optional(),
  totalSupply: z.number(),
  virtualSolReserves: z.number(),
  virtualTokenReserves: z.number(),
  marketCap: z.number(),
  usdMarketCap: z.number(),
  isCurrentlyLive: z.boolean(),
  complete: z.boolean(),
  nsfw: z.boolean(),
  raydiumPool: z.string().nullable().optional(),
  marketId: z.string().nullable().optional(),
  mayhemState: z.string().nullable().optional(),
  numParticipants: z.number().nullable().optional(),
  thumbnail: z.string().nullable().optional(),
  runnerHeadline: z.string().nullable().optional(),
});

const pumpFunToolInputSchema = z.object({
  limit: z.number().int().positive().max(100).optional(),
  onlyLive: z.boolean().optional(),
  minUsdMarketCap: z.number().nonnegative().optional(),
  dataset: z.enum(["forYou", "runners"]).optional(),
});

type PumpFunToolInput = z.infer<typeof pumpFunToolInputSchema>;

function buildPumpFunToolResponse(
  sourceData: ReturnType<typeof getPumpFunListings> | ReturnType<typeof getPumpFunRunners>,
  input: PumpFunToolInput,
  sourceUrl: string
) {
  let filtered: PumpFunListing[] = sourceData.listings;

  if (input?.onlyLive) {
    filtered = filtered.filter((item) => item.isCurrentlyLive);
  }

  if (typeof input?.minUsdMarketCap === "number") {
    const minCap = input.minUsdMarketCap;
    filtered = filtered.filter((item) => item.usdMarketCap >= minCap);
  }

  if (typeof input?.limit === "number") {
    filtered = filtered.slice(0, input.limit);
  }

  return {
    listings: filtered,
    lastUpdated: sourceData.lastUpdated
      ? sourceData.lastUpdated.toISOString()
      : null,
    source: sourceUrl,
    error: sourceData.lastError ?? null,
  };
}

export function createPumpFunListingsTool() {
  return tool({
    description:
      "Fetch cached pump.fun trending coin listings (refreshed every 30 seconds).",
    inputSchema: pumpFunToolInputSchema,
    outputSchema: z.object({
      listings: z.array(pumpFunListingSchema),
      lastUpdated: z.string().nullable(),
      source: z.string(),
      error: z.string().nullable().optional(),
    }),
    execute: async (input: PumpFunToolInput) => {
      const dataset = input?.dataset ?? "forYou";
      const sourceData =
        dataset === "runners" ? getPumpFunRunners() : getPumpFunListings();

      const sourceUrl =
        dataset === "runners"
          ? PUMP_FUN_RUNNERS_SOURCE_URL
          : PUMP_FUN_SOURCE_URL;

      return buildPumpFunToolResponse(sourceData, input, sourceUrl);
    },
  });
}

export function createPumpFunRunnersTool() {
  return tool({
    description:
      "Fetch cached pump.fun runner headlines (refreshed every 30 seconds).",
    inputSchema: pumpFunToolInputSchema.omit({ dataset: true }),
    outputSchema: z.object({
      listings: z.array(pumpFunListingSchema),
      lastUpdated: z.string().nullable(),
      source: z.string(),
      error: z.string().nullable().optional(),
    }),
    execute: async (input: PumpFunToolInput) => {
      const sourceData = getPumpFunRunners();
      return buildPumpFunToolResponse(
        sourceData,
        input,
        PUMP_FUN_RUNNERS_SOURCE_URL
      );
    },
  });
}

