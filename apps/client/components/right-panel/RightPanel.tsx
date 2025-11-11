import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/theme/theme';
import { useWallet } from '@/contexts/WalletContext';
import { useMainShell } from '@/contexts/MainShellContext';
import { useGrid } from '@/contexts/GridContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTransactionGuard } from '@/hooks/useTransactionGuard';
import { useActiveConversationContext } from '@/contexts/ActiveConversationContext';
import { PumpFunRecommendations } from '@/components/wallet/PumpFunRecommendations';
import { usePumpFunListings } from '@/hooks/usePumpFunListings';
import DepositModal from '@/components/wallet/DepositModal';
import SendModal from '@/components/wallet/SendModal';
import { storage, SESSION_STORAGE_KEYS } from '@/lib/storage';
import { sendToken } from '@/features/wallet';
import { WalletItem } from '@/components/wallet/WalletItem';
import type { EnrichedToken } from '@/features/wallet';
import type { WalletSignature } from '@darkresearch/mallory-shared';
import type { PumpFunListing } from '@/features/wallet/services';

type TabKey = 'tokens' | 'history';

type PendingSend = {
  recipientAddress: string;
  amount: string;
  tokenAddress?: string;
};

export function RightPanel() {
  const router = useRouter();
  const { walletData, isRefreshing, refreshWalletData } = useWallet();
  const { isMobile, toggleRightPanel } = useMainShell();
  const { gridAccount, solanaAddress } = useGrid();
  const { user } = useAuth();
  const { ensureGridSession } = useTransactionGuard();
  const { conversationId: activeConversationId } = useActiveConversationContext();

  const [activeTab, setActiveTab] = useState<TabKey>('tokens');
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [pendingSend, setPendingSend] = useState<PendingSend | null>(null);

  const walletSummary = useMemo(() => {
    const holdings: EnrichedToken[] = walletData?.holdings ?? [];
    const history: WalletSignature[] = walletData?.history ?? [];
    return {
      balance: walletData?.totalBalance ?? 0,
      holdings,
      history,
    };
  }, [walletData]);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      const stored = await storage.session.getItem(SESSION_STORAGE_KEYS.PENDING_SEND);
      if (!stored) return;

      try {
        const parsed = JSON.parse(stored) as PendingSend;
        if (isMounted) {
          setPendingSend(parsed);
        }
      } catch (error) {
        console.error('Failed to parse pending send payload', error);
        await storage.session.removeItem(SESSION_STORAGE_KEYS.PENDING_SEND);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!pendingSend || !gridAccount) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const result = await sendToken(
          pendingSend.recipientAddress,
          pendingSend.amount,
          pendingSend.tokenAddress
        );

        if (!result.success) {
          throw new Error(result.error || 'Failed to send tokens');
        }

        await refreshWalletData();
      } catch (error) {
        console.error('Pending send failed', error);
        Alert.alert(
          'Transaction failed',
          error instanceof Error ? error.message : 'Unable to complete transaction.'
        );
      } finally {
        if (!cancelled) {
          setPendingSend(null);
        }
        await storage.session.removeItem(SESSION_STORAGE_KEYS.PENDING_SEND);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pendingSend, gridAccount, refreshWalletData]);

  const handleRefresh = async () => {
    await refreshWalletData();
  };

  const handleSendToken = async (
    recipientAddress: string,
    amount: string,
    tokenAddress?: string
  ): Promise<void> => {
    const pendingPayload: PendingSend = { recipientAddress, amount, tokenAddress };

    const canProceed = await ensureGridSession(
      'send transaction',
      '/(main)/chat',
      theme.colors.background,
      theme.colors.textPrimary
    );

    if (!canProceed) {
      setPendingSend(pendingPayload);
      await storage.session.setItem(
        SESSION_STORAGE_KEYS.PENDING_SEND,
        JSON.stringify(pendingPayload)
      );
      setShowSendModal(false);
      return;
    }

    const result = await sendToken(recipientAddress, amount, tokenAddress);
    if (!result.success) {
      throw new Error(result.error || 'Failed to send tokens');
    }

    await refreshWalletData();
    await storage.session.removeItem(SESSION_STORAGE_KEYS.PENDING_SEND);
  };

  const {
    listings: pumpFunListings,
    isLoading: isPumpFunLoading,
    error: pumpFunError,
    serverError: pumpFunServerError,
    lastUpdated: pumpFunLastUpdated,
    refresh: refreshPumpFunListings,
  } = usePumpFunListings({
    fetchLimit: 6,
    displayLimit: 3,
    pollIntervalMs: 30_000,
  });

  const handleBuyRecommendation = useCallback(
    async (listing: PumpFunListing) => {
      const canProceed = await ensureGridSession(
        'initiate pump.fun buy order',
        '/(main)/chat',
        theme.colors.background,
        theme.colors.textPrimary
      );

      if (!canProceed) {
        Alert.alert(
          'Verification required',
          'We need to verify your Grid session before trading. Complete the verification and try again.'
        );
        return;
      }

      if (!activeConversationId) {
        Alert.alert(
          'Open a chat first',
          'Start a conversation with Malliora in chat before sending automated buy orders.'
        );
        return;
      }

      const marketCapDisplay = listing.usdMarketCap.toLocaleString(undefined, {
        maximumFractionDigits: 0,
      });

      const buyPrompt = [
        `Research ${listing.name} (${listing.symbol}) and prepare a Pump.fun buy.`,
        `Mint address: ${listing.mint}.`,
        `Current USD market cap: $${marketCapDisplay}.`,
        'Follow our trading playbook: analyze runners/on-chain data, confirm liquidity and smart money flows, then execute a buy with our standard sizing once the thesis checks out.',
        'Manage slippage safely, report key findings, and summarize execution details for the team.',
      ].join('\n');

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('chat:sendMessage', {
            detail: { conversationId: activeConversationId, message: buyPrompt },
          })
        );
      }

      Alert.alert(
        'Order sent to Malliora',
        `We asked Malliora to buy ${listing.name}. Watch the chat for execution details.`,
        [
          {
            text: 'View chat',
            onPress: () => router.push('/(main)/chat'),
          },
          { text: 'Stay here', style: 'cancel' },
        ]
      );
    },
    [activeConversationId, ensureGridSession, router]
  );

  const handleQuickAction = (actionId: string) => {
    switch (actionId) {
      case 'wallet':
        setShowDepositModal(true);
        break;
      case 'analytics':
        Alert.alert('Coming soon', 'Portfolio analytics will land in a future update.');
        break;
      case 'intel':
        Alert.alert('Coming soon', 'Market intelligence dashboards are under construction.');
        break;
      case 'bridge':
        Alert.alert('Coming soon', 'Cross-chain bridge support is on the roadmap.');
        break;
      default:
        break;
    }
  };

  const currentAddress = gridAccount?.address || solanaAddress || user?.solanaAddress || '';

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >

        <View style={styles.walletCard}>
          <View style={styles.walletBalanceWrapper}>
            <Pressable
              style={styles.refreshChip}
              accessibilityRole="button"
              accessibilityLabel="Refresh wallet"
              onPress={handleRefresh}
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={theme.colors.textPrimary} />
              ) : (
                <Ionicons name="refresh" size={16} color={theme.colors.textPrimary} />
              )}
            </Pressable>
            <Text style={styles.walletBalanceValue}>
              ${walletSummary.balance.toFixed(2)}
            </Text>
          </View>

          <View style={styles.actionButtonsContainer}>
            <View style={styles.actionButtonBlock}>
              <Pressable
                style={[styles.actionButtonCircle, styles.actionButtonPrimary]}
                accessibilityRole="button"
                accessibilityLabel="Fund wallet"
                onPress={() => setShowDepositModal(true)}
              >
                <Ionicons name="add" size={20} color={theme.colors.textPrimary} />
              </Pressable>
              <Text style={styles.actionButtonLabel}>Add Money</Text>
            </View>
            <View style={styles.actionButtonBlock}>
              <Pressable
                style={[styles.actionButtonCircle, styles.actionButtonPrimary]}
                accessibilityRole="button"
                accessibilityLabel="Send tokens"
                onPress={() => setShowSendModal(true)}
              >
                <Ionicons name="arrow-forward" size={20} color={theme.colors.textPrimary} />
              </Pressable>
              <Text style={styles.actionButtonLabel}>Send</Text>
            </View>
          </View>

          <View style={styles.tabRow}>
            {(['tokens', 'history'] as TabKey[]).map((tab) => (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[styles.tabItem, activeTab === tab && styles.tabItemActive]}
                accessibilityRole="button"
                accessibilityLabel={`Show ${tab}`}
              >
                <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.tabContent}>
            {activeTab === 'tokens' ? (
              walletSummary.holdings.length > 0 ? (
                <>
                  <Text style={styles.sectionTitle}>Current holdings</Text>
                  <View style={styles.tokensList}>
                    {walletSummary.holdings.map((holding, index) => (
                      <WalletItem
                        key={`${holding.tokenAddress}-${index}`}
                        tokenAddress={holding.tokenAddress}
                        tokenPfp={holding.tokenPfp}
                        tokenName={holding.tokenName}
                        tokenSymbol={holding.tokenSymbol}
                        holdings={holding.holdings}
                        holdingsValue={holding.holdingsValue}
                        tokenPrice={holding.tokenPrice}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <View style={styles.emptyTab}>
                  <Text style={styles.emptyTabTitle}>No tokens found</Text>
                  <Text style={styles.emptyTabSubtitle}>
                    Fund your wallet to see balances here.
                  </Text>
                </View>
              )
            ) : null}

            {activeTab === 'history' ? (
              walletSummary.history && walletSummary.history.length > 0 ? (
                <View style={styles.historyList}>
                  {walletSummary.history.map((entry) => (
                    <Pressable
                      key={entry.signature}
                      style={styles.historyItem}
                      onPress={() => Linking.openURL(entry.solscanUrl)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open transaction ${entry.signature} on Solscan`}
                    >
                      <View style={styles.historyHeader}>
                        <Text style={styles.historySignature}>
                          {truncateSignature(entry.signature)}
                        </Text>
                        <Ionicons
                          name="open-outline"
                          size={16}
                          color={theme.colors.primary}
                          style={styles.historyExternalIcon}
                        />
                      </View>
                      <View style={styles.historyMetaRow}>
                        <Text style={styles.historyMetaText}>
                          Slot {entry.slot.toLocaleString()}
                        </Text>
                        <Text style={styles.historyMetaText}>
                          {entry.blockTime
                            ? formatHistoryTimestamp(entry.blockTime)
                            : 'Pending'}
                        </Text>
                      </View>
                      {entry.err ? (
                        <Text style={styles.historyErrorText}>Failed</Text>
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyTab}>
                  <Text style={styles.emptyTabTitle}>No transactions yet</Text>
                  <Text style={styles.emptyTabSubtitle}>
                    Your recent swaps and sends will appear here.
                  </Text>
                </View>
              )
            ) : null}
          </View>
        </View>

        <PumpFunRecommendations
          listings={pumpFunListings}
          isLoading={isPumpFunLoading}
          error={pumpFunError}
          serverError={pumpFunServerError}
          lastUpdated={pumpFunLastUpdated}
          onRefresh={refreshPumpFunListings}
          onBuy={handleBuyRecommendation}
        />

      </ScrollView>

      <DepositModal
        visible={showDepositModal}
        onClose={() => setShowDepositModal(false)}
        solanaAddress={currentAddress}
      />

      <SendModal
        visible={showSendModal}
        onClose={() => setShowSendModal(false)}
        onSend={handleSendToken}
        holdings={walletData?.holdings ?? []}
      />
    </>
  );
}

function formatUsdValue(value?: number): string {
  if (typeof value === 'number') {
    return value.toFixed(2);
  }
  return '0.00';
}

function truncateSignature(signature: string, visibleChars = 6): string {
  if (signature.length <= visibleChars * 2) {
    return signature;
  }
  return `${signature.slice(0, visibleChars)}…${signature.slice(-visibleChars)}`;
}

function formatHistoryTimestamp(blockTimeSeconds: number): string {
  const date = new Date(blockTimeSeconds * 1000);
  return date.toLocaleString();
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  walletCard: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.xl,
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginBottom: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.lg,
  },
  walletHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletTitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  refreshButton: {
    padding: theme.spacing.xs,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  walletBalanceValue: {
    color: theme.colors.primary,
    fontSize: theme.typography.sizes.display,
    fontFamily: 'Satoshi-Bold',
    fontWeight: '700',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.xl,
  },
  actionButtonBlock: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  actionButtonCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonPrimary: {
    backgroundColor: theme.colors.primary,
  },
  actionButtonSecondary: {
    backgroundColor: theme.colors.accent,
  },
  actionButtonLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xs,
    fontWeight: '600',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.pill,
    padding: 4,
    borderColor: theme.colors.border,
    borderWidth: 1,
    minWidth: 220,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
  },
  tabItemActive: {
    backgroundColor: theme.colors.primary,
  },
  tabLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: theme.colors.textPrimary,
  },
  tabContent: {
    alignSelf: 'stretch',
    gap: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.sm,
  },
  tokensList: {
    gap: theme.spacing.sm,
    width: '100%',
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    borderBottomColor: theme.colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tokenBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
    overflow: 'hidden',
  },
  tokenBadgeText: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  tokenBadgeImage: {
    width: '100%',
    height: '100%',
  },
  tokenMeta: {
    flex: 1,
  },
  tokenSymbol: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  tokenBalance: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    marginTop: 2,
  },
  tokenValue: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  emptyTab: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    padding: theme.spacing.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  emptyTabTitle: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.md,
  },
  emptyTabSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.sm,
    marginTop: theme.spacing.xs,
  },
  historyList: {
    gap: theme.spacing.sm,
  },
  historyItem: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderColor: theme.colors.border,
    borderWidth: 1,
    padding: theme.spacing.md,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historySignature: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.sm,
  },
  historyExternalIcon: {
    marginLeft: theme.spacing.sm,
  },
  historyMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.xs,
  },
  historyMetaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
  },
  historyErrorText: {
    marginTop: theme.spacing.xs,
    color: theme.colors.error,
    fontSize: theme.typography.sizes.xs,
    fontWeight: '600',
  },
  walletBalanceWrapper: {
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  refreshChip: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

export default RightPanel;

