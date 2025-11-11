/**
 * API Request/Response Types
 * Shared between client and server
 */

import type { ClientContext } from '../chat/clientContext';

export interface AgentRiskParameters {
  /** Maximum percentage of portfolio to risk per trade (0-1) */
  riskTolerance?: number;
  /** Stop loss expressed as multiple of entry (e.g. 0.2 => -20%) */
  stopLoss?: number;
  /** Take profit multiple (e.g. 3 => +300%) */
  takeProfit?: number;
  /** Maximum position size in SOL or base currency */
  maxPositionSize?: number;
}

export interface AgentProfile extends AgentRiskParameters {
  name: string;
  strategy: string;
  personality?: string;
  focusTokens?: string[];
  goal?: string;
  notes?: string;
}

export interface AgentWorkflowState {
  currentGoal?: string;
  pendingActions?: string[];
  completedActions?: string[];
  performance?: {
    realizedPnl?: number;
    unrealizedPnl?: number;
    totalTrades?: number;
    winRate?: number;
  };
  lastActionAt?: string;
}

export interface AgentConversationMetadata {
  agentName?: string | null;
  agentStatus?: 'active' | 'paused' | 'archived' | string | null;
  agentProfile?: AgentProfile | null;
  workflowState?: AgentWorkflowState | null;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  conversationId: string;
  userId: string;
  clientContext?: ClientContext;
}

export interface HoldingsRequest {
  userId: string;
}

export interface HoldingsResponse {
  success: boolean;
  holdings: TokenHolding[];
  totalValue: number;
  smartAccountAddress?: string;
  history?: WalletSignature[];
  error?: string;
}

export interface TokenHolding {
  tokenAddress: string;
  symbol: string;
  balance: string;
  decimals: number;
  uiAmount: number;
  price?: number;
  value?: number;
  name?: string;
  logoUrl?: string;
}

export interface WalletSignature {
  signature: string;
  slot: number;
  blockTime?: number | null;
  err?: Record<string, unknown> | null;
  solscanUrl: string;
}

export interface ApiError {
  error: string;
  message?: string;
  code?: string;
}

