import { tool } from "ai";
import { z } from "zod";
import { createGridClient } from "../../../lib/gridClient";
import { type GridTokenSender } from "@darkresearch/mallory-shared";
import { executeOrder, createLimitOrder } from "../../../lib/solana";

interface X402Context {
  gridSessionSecrets: any;
  gridSession: any;
}

export function createSwapTool(x402Context?: X402Context) {
  if (!x402Context) {
    return null;
  }

  return tool({
    description: "Swap tokens on Solana.",
    inputSchema: z.object({
      inputMint: z
        .string()
        .describe("The mint address of the token to swap from"),
      outputMint: z
        .string()
        .describe("The mint address of the token to swap to"),
      amount: z
        .number()
        .describe("The amount of tokens to swap in UI readable amount"),
    }),
    outputSchema: z.object({
      swapSignature: z
        .string()
        .describe("The transaction signature of the swap"),
      inAmount: z.string().describe("The amount of tokens swapped in"),
      outAmount: z.string().describe("The amount of tokens received"),
      swapUsdValue: z.string().describe("The USD value of the swap"),
      inputDecimals: z
        .number()
        .describe(
          "The number of decimals of the input token divide our amount by this"
        ),
      outputDecimals: z
        .number()
        .describe(
          "The number of decimals of the output token divide our amount by this"
        ),
    }),
    execute: async ({
      inputMint,
      outputMint,
      amount,
    }: {
      inputMint: string;
      outputMint: string;
      amount: number;
    }) => {
      return await executeOrder(inputMint, outputMint, amount, x402Context);
    },
  });
}

export function createLimitOrderTool(x402Context?: X402Context) {
  if (!x402Context) {
    return null;
  }

  return tool({
    description: "Create a limit order on Solana using Jupiter Trigger API.",
    inputSchema: z.object({
      inputMint: z
        .string()
        .describe("The mint address of the token to sell (maker token)"),
      outputMint: z
        .string()
        .describe("The mint address of the token to receive (taker token)"),
      inputAmount: z
        .number()
        .positive()
        .describe("Amount of input token to offer (UI readable amount)"),
      outputAmount: z
        .number()
        .positive()
        .describe(
          "Desired amount of output token to receive (UI readable amount)"
        ),
      slippageBps: z
        .number()
        .int()
        .nonnegative()
        .optional()
        .describe(
          "Optional slippage tolerance in basis points (defaults to Jupiter exact mode)"
        ),
      expiredAt: z
        .number()
        .int()
        .optional()
        .describe("Optional unix timestamp in seconds when the order should expire"),
      wrapAndUnwrapSol: z
        .boolean()
        .optional()
        .describe("Whether SOL should be wrapped/unwrapped automatically (default true)"),
      feeAccount: z
        .string()
        .optional()
        .describe(
          "Optional referral fee token account of the output mint for trigger fees"
        ),
      computeUnitPrice: z
        .string()
        .optional()
        .describe(
          "Optional compute unit price setting; defaults to 'auto' when omitted"
        ),
    }),
    outputSchema: z.object({
      orderId: z.string().describe("Identifier for the created limit order"),
      requestId: z
        .string()
        .describe(
          "Request identifier returned by Jupiter Trigger API (for execute endpoint)"
        ),
      transactionSignature: z
        .string()
        .describe("The signature of the submitted transaction"),
      makingAmount: z
        .string()
        .describe(
          "Amount of input token submitted in base units (according to mint decimals)"
        ),
      takingAmount: z
        .string()
        .describe(
          "Desired amount of output token in base units (according to mint decimals)"
        ),
      inputDecimals: z
        .number()
        .int()
        .describe("Decimals for the input token mint"),
      outputDecimals: z
        .number()
        .int()
        .describe("Decimals for the output token mint"),
    }),
    execute: async (
      {
        inputMint,
        outputMint,
        inputAmount,
        outputAmount,
        slippageBps,
        expiredAt,
        wrapAndUnwrapSol,
        feeAccount,
        computeUnitPrice,
      }: {
        inputMint: string;
        outputMint: string;
        inputAmount: number;
        outputAmount: number;
        slippageBps?: number;
        expiredAt?: number;
        wrapAndUnwrapSol?: boolean;
        feeAccount?: string;
        computeUnitPrice?: string;
      }
    ) => {
      return await createLimitOrder(
        {
          inputMint,
          outputMint,
          inputAmount,
          outputAmount,
          slippageBps,
          expiredAt,
          wrapAndUnwrapSol,
          feeAccount,
          computeUnitPrice,
        },
        x402Context
      );
    },
  });
}
