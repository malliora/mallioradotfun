import { Connection, PublicKey } from "@solana/web3.js";
import { getMint } from "@solana/spl-token";
import { createGridClient } from "./gridClient";

interface X402Context {
  gridSessionSecrets: any;
  gridSession: any;
}

export async function executeOrder(
  inputMint: string,
  outputMint: string,
  amount: number,
  x402Context?: X402Context
) {
  if (!x402Context) {
    throw new Error("X402 context is required");
  }
  try {
    const gridClient = createGridClient();
    const connection = new Connection(
      process.env.SOLANA_RPC_URL ||
        process.env.EXPO_PUBLIC_SOLANA_RPC_URL ||
        "https://api.mainnet-beta.solana.com",
      "confirmed"
    );
    let mintAccount = await getMint(connection, new PublicKey(inputMint));
    if (!mintAccount) {
      throw new Error("Mint not found");
    }
    const inputDecimals = mintAccount.decimals;
    const inputAmountInLamports = Math.floor(amount * 10 ** inputDecimals);
    console.log("INPUT AMOUNT IN LAMPORTS", inputAmountInLamports);
    console.log("INPUT AMOUNT", amount);
    mintAccount = await getMint(connection, new PublicKey(outputMint));
    if (!mintAccount) {
      throw new Error("Mint not found");
    }
    const outputDecimals = mintAccount.decimals;
    const quoteUrl =
      "https://lite-api.jup.ag/swap/v1/quote" +
      `?slippageBps=1000&swapMode=ExactIn&restrictIntermediateTokens=true&maxAccounts=40&instructionVersion=V1&onlyDirectRoutes=false&inputMint=${inputMint}&outputMint=${outputMint}&amount=${inputAmountInLamports}&asLegacyTransaction=true`;
    const quoteResponse = await fetch(quoteUrl);
    const quoteData = await quoteResponse.json();
    const { inAmount, outAmount, swapUsdValue } = quoteData as {
      inAmount: string;
      outAmount: string;
      swapUsdValue: string;
    };
    const swapUrl = "https://lite-api.jup.ag/swap/v1/swap";
    const options = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userPublicKey: x402Context.gridSession.address,
        quoteResponse: quoteData,
        useSharedAccounts: false,
      }),
    };
    try {
      const swapResponse = await fetch(swapUrl, options);
      const swapData = (await swapResponse.json()) as {
        swapTransaction: string;
      };
      const serialized = Buffer.from(swapData.swapTransaction, 'base64');
      console.log("SERIALIZED LENGTH", serialized.length);
      const transactionPayload = await gridClient.prepareArbitraryTransaction(
        x402Context.gridSession.address,
        {
          transaction: swapData.swapTransaction,
          fee_config: {
            currency: "sol",
            payer_address: x402Context.gridSession.address,
            self_managed_fees: false,
          },
        }
      );
      console.log("TRANSACTION PAYLOAD", transactionPayload);
      if (!transactionPayload || !transactionPayload.data) {
        throw new Error('Failed to prepare transaction');
      }
      const result = await gridClient.signAndSend({
        sessionSecrets: x402Context.gridSessionSecrets,
        session: x402Context.gridSession.authentication,
        transactionPayload: transactionPayload.data,
        address: x402Context.gridSession.address
      });
      console.log("RESULT123", result);
      return {
        swapSignature: result.transaction_signature,
        inAmount: String(Number(inAmount) / 10 ** inputDecimals),
        outAmount: String(Number(outAmount) / 10 ** outputDecimals),
        swapUsdValue: swapUsdValue,
        inputDecimals: inputDecimals,
        outputDecimals: outputDecimals,
      };
    } catch (error) {
      console.error(error);
    }
  } catch (error) {
    console.error(error);
  }
}

interface CreateLimitOrderParams {
  inputMint: string;
  outputMint: string;
  inputAmount: number;
  outputAmount: number;
  slippageBps?: number;
  expiredAt?: number;
  computeUnitPrice?: "auto" | string;
  wrapAndUnwrapSol?: boolean;
  feeAccount?: string;
}

export async function createLimitOrder(
  params: CreateLimitOrderParams,
  x402Context?: X402Context
) {
  if (!x402Context) {
    throw new Error("X402 context is required");
  }

  const {
    inputMint,
    outputMint,
    inputAmount,
    outputAmount,
    slippageBps,
    expiredAt,
    computeUnitPrice = "auto",
    wrapAndUnwrapSol = true,
    feeAccount,
  } = params;

  if (!inputMint || !outputMint) {
    throw new Error("Both inputMint and outputMint are required");
  }

  if (inputAmount <= 0 || outputAmount <= 0) {
    throw new Error("inputAmount and outputAmount must be greater than 0");
  }

  try {
    const gridClient = createGridClient();
    const connection = new Connection(
      process.env.SOLANA_RPC_URL ||
        process.env.EXPO_PUBLIC_SOLANA_RPC_URL ||
        "https://api.mainnet-beta.solana.com",
      "confirmed"
    );

    const inputMintAccount = await getMint(connection, new PublicKey(inputMint));
    const outputMintAccount = await getMint(
      connection,
      new PublicKey(outputMint)
    );

    if (!inputMintAccount || !outputMintAccount) {
      throw new Error("Unable to fetch mint information for limit order");
    }

    const makingAmountLamports = Math.round(
      inputAmount * 10 ** inputMintAccount.decimals
    );
    const takingAmountLamports = Math.round(
      outputAmount * 10 ** outputMintAccount.decimals
    );

    const triggerUrl = "https://lite-api.jup.ag/trigger/v1/createOrder";

    const triggerBody: any = {
      inputMint,
      outputMint,
      maker: x402Context.gridSession.address,
      payer: x402Context.gridSession.address,
      params: {
        makingAmount: makingAmountLamports.toString(),
        takingAmount: takingAmountLamports.toString(),
      },
      computeUnitPrice,
      wrapAndUnwrapSol,
    };

    if (typeof slippageBps === "number") {
      triggerBody.params.slippageBps = slippageBps;
    }
    if (typeof expiredAt === "number") {
      triggerBody.params.expiredAt = expiredAt;
    }
    if (feeAccount) {
      triggerBody.feeAccount = feeAccount;
    }

    const triggerResponse = await fetch(triggerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(triggerBody),
    });

    if (!triggerResponse.ok) {
      const errorBody = await triggerResponse.text();
      throw new Error(
        `Failed to create limit order: ${triggerResponse.status} ${errorBody}`
      );
    }

    const triggerData = (await triggerResponse.json()) as {
      order: string;
      transaction: string;
      requestId: string;
      error?: string;
      cause?: string;
    };

    if (!triggerData.transaction || !triggerData.order) {
      const message =
        triggerData.error ??
        triggerData.cause ??
        "Unknown error creating limit order";
      throw new Error(message);
    }

    const serialized = Buffer.from(triggerData.transaction, "base64");
    const transactionPayload = await gridClient.prepareArbitraryTransaction(
      x402Context.gridSession.address,
      {
        transaction: serialized.toString("base64"),
        fee_config: {
          currency: "sol",
          payer_address: x402Context.gridSession.address,
          self_managed_fees: false,
        },
      }
    );

    if (!transactionPayload || !transactionPayload.data) {
      throw new Error("Failed to prepare limit order transaction");
    }

    const result = await gridClient.signAndSend({
      sessionSecrets: x402Context.gridSessionSecrets,
      session: x402Context.gridSession.authentication,
      transactionPayload: transactionPayload.data,
      address: x402Context.gridSession.address,
    });

    return {
      orderId: triggerData.order,
      requestId: triggerData.requestId,
      transactionSignature: result.transaction_signature,
      makingAmount: makingAmountLamports.toString(),
      takingAmount: takingAmountLamports.toString(),
      inputDecimals: inputMintAccount.decimals,
      outputDecimals: outputMintAccount.decimals,
    };
  } catch (error) {
    console.error(error);
    throw error;
  }
}
