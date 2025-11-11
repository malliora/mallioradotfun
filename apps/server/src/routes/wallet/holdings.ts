import express, { Request, Response, Router } from "express";
import {
  authenticateUser,
  AuthenticatedRequest,
} from "../../middleware/auth.js";
import { supabase } from "../../lib/supabase.js";
import type {
  HoldingsResponse,
  TokenHolding,
  WalletSignature,
} from "@darkresearch/mallory-shared";
import { Connection, PublicKey } from "@solana/web3.js";

const router: Router = express.Router();

interface GridBalanceResponse {
  data: {
    address: string;
    lamports: number;
    sol: number;
    tokens: Array<{
      token_address: string;
      amount: number;
      amount_decimal: string;
      decimals: number;
      symbol: string;
      name: string;
      logo_url?: string;
    }>;
  };
  metadata: {
    request_id: string;
    timestamp: string;
  };
}

interface JupiterTokenInfo {
  id: string;
  symbol?: string;
  name?: string;
  icon?: string;
  decimals?: number;
  usdPrice?: number;
}

const JUPITER_TOKENS_SEARCH_URL = "https://lite-api.jup.ag/tokens/v2/search";

async function fetchJupiterTokenData(
  tokenAddresses: string[]
): Promise<Map<string, JupiterTokenInfo>> {
  const resultMap = new Map<string, JupiterTokenInfo>();

  if (tokenAddresses.length === 0) {
    return resultMap;
  }

  // Jupiter allows up to 100 mints per query; chunk if necessary
  const chunkSize = 100;
  const chunks: string[][] = [];
  for (let i = 0; i < tokenAddresses.length; i += chunkSize) {
    chunks.push(tokenAddresses.slice(i, i + chunkSize));
  }

  for (const chunk of chunks) {
    const query = encodeURIComponent(chunk.join(","));
    const url = `${JUPITER_TOKENS_SEARCH_URL}?query=${query}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.warn(
          "⚠️ Jupiter token search response not OK:",
          response.status,
          response.statusText
        );
        continue;
      }

      const data = (await response.json()) as any;
      if (!Array.isArray(data)) {
        console.warn("⚠️ Unexpected Jupiter token search payload:", data);
        continue;
      }

      for (const tokenInfo of data) {
        if (!tokenInfo?.id) {
          continue;
        }
        resultMap.set(tokenInfo.id, tokenInfo as JupiterTokenInfo);
      }
    } catch (error) {
      console.error("❌ Jupiter token search error:", error);
    }
  }

  return resultMap;
}

const SOLANA_RPC_URL =
  process.env.SOLANA_RPC_URL ||
  process.env.EXPO_PUBLIC_SOLANA_RPC_URL ||
  "https://api.mainnet-beta.solana.com";

const MAX_SIGNATURE_LIMIT = 20;

async function fetchRecentSignatures(
  walletAddress: string,
  limit = 10
): Promise<WalletSignature[]> {
  const boundedLimit = Math.min(Math.max(limit, 1), MAX_SIGNATURE_LIMIT);
  try {
    const connection = new Connection(SOLANA_RPC_URL, "confirmed");
    const publicKey = new PublicKey(walletAddress);
    const signatures = await connection.getSignaturesForAddress(publicKey, {
      limit: boundedLimit,
    });

    return signatures.map((sig) => ({
      signature: sig.signature,
      slot: sig.slot,
      blockTime: sig.blockTime ?? null,
      err: sig.err ?? null,
      solscanUrl: `https://solscan.io/tx/${sig.signature}`,
    }));
  } catch (error) {
    console.error("❌ Error fetching signatures:", error);
    return [];
  }
}

/**
 * Get wallet holdings with price enrichment
 * GET /api/wallet/holdings?address=<wallet_address>
 *
 * Query params:
 * - address: Solana wallet address (required)
 */
router.get("/", authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const walletAddress = req.query.address as string;

    console.log("💰 Getting holdings for user:", user.id);

    // Validate wallet address is provided
    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        holdings: [],
        totalValue: 0,
        error: "Wallet address is required (query param: address)",
      } as HoldingsResponse);
    }

    console.log("💰 Wallet address:", walletAddress);

    // Fetch balances from Grid API
    const gridUrl = `https://grid.squads.xyz/api/grid/v1/accounts/${walletAddress}/balances`;
    console.log("💰 Fetching from Grid:", {
      url: gridUrl,
      environment: process.env.GRID_ENV || "production",
      hasApiKey: !!process.env.GRID_API_KEY,
    });

    const gridResponse = await fetch(gridUrl, {
      headers: {
        Authorization: `Bearer ${process.env.GRID_API_KEY}`,
        "x-grid-environment": process.env.GRID_ENV || "production",
      },
    });

    console.log("💰 Grid API response status:", gridResponse.status);

    if (!gridResponse.ok) {
      const errorText = await gridResponse.text();
      console.error("💰 Grid API error response:", {
        status: gridResponse.status,
        statusText: gridResponse.statusText,
        body: errorText,
      });
      throw new Error(`Grid API error: ${gridResponse.status} - ${errorText}`);
    }

    const gridData = (await gridResponse.json()) as GridBalanceResponse;

    if (!gridData.data) {
      console.error("💰 Grid response missing data field:", gridData);
      throw new Error("Failed to fetch balances from Grid - no data field");
    }

    const tokens = gridData.data.tokens || [];
    console.log("💰 Found", tokens.length, "tokens from Grid");

    // Prepare tokens for enrichment
    const tokensToEnrich = tokens
      .filter((token) => parseFloat(token.amount_decimal) > 0)
      .map((token) => {
        // Convert native SOL to wSOL for Birdeye
        let address = token.token_address;
        if (address === "11111111111111111111111111111111") {
          address = "So11111111111111111111111111111111111111112";
        }
        return {
          address,
          symbol: token.symbol,
          name: token.name,
          holdings: parseFloat(token.amount_decimal),
          decimals: token.decimals,
          balance: token.amount,
        };
      });

    // Fetch token metadata and pricing from Jupiter Tokens API
    const tokenAddresses = tokensToEnrich.map((t) => t.address);
    const jupiterTokenMap = await fetchJupiterTokenData(tokenAddresses);

    // Enrich holdings with Jupiter data
    const enrichedHoldings: TokenHolding[] = tokensToEnrich.map((token) => {
      const jupiterInfo = jupiterTokenMap.get(token.address);
      const price = jupiterInfo?.usdPrice ?? 0;

      return {
        tokenAddress: token.address,
        symbol: jupiterInfo?.symbol || token.symbol,
        balance: token.balance.toString(),
        decimals: jupiterInfo?.decimals ?? token.decimals,
        uiAmount: token.holdings,
        price,
        value: price * token.holdings,
        name: jupiterInfo?.name || token.name,
        logoUrl: jupiterInfo?.icon,
      };
    });

    const totalValue = enrichedHoldings.reduce(
      (sum, h) => sum + (h.value || 0),
      0
    );

    console.log(
      "✅ Holdings enriched:",
      enrichedHoldings.length,
      "tokens, $",
      totalValue.toFixed(2)
    );

    const historyLimit = Number(req.query.historyLimit ?? 10);
    const history = await fetchRecentSignatures(walletAddress, historyLimit);

    res.json({
      success: true,
      holdings: enrichedHoldings,
      totalValue,
      smartAccountAddress: walletAddress,
      history,
    } as HoldingsResponse);
  } catch (error) {
    console.error("❌ Holdings error:", error);
    res.status(500).json({
      success: false,
      holdings: [],
      totalValue: 0,
      error:
        error instanceof Error ? error.message : "Failed to fetch holdings",
    } as HoldingsResponse);
  }
});

export { router as holdingsRouter };
