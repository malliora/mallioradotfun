import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableButton } from '@/components/ui/PressableButton';
import { theme } from '@/theme/theme';
import type { PumpFunListing } from '@/features/wallet/services';

const { colors, spacing, radii } = theme;

interface PumpFunRecommendationsProps {
  listings: PumpFunListing[];
  isLoading: boolean;
  error: string | null;
  serverError: string | null;
  lastUpdated: Date | null;
  onRefresh: () => void;
  onBuy: (listing: PumpFunListing) => void;
}

const FALLBACK_THUMBNAIL = 'https://pump.fun/_next/static/media/logo.408a6e53.svg';

function formatUsd(rawValue: number): string {
  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return '—';
  }

  const trimmed = Number(rawValue.toFixed(2));

  if (trimmed >= 1_000_000_000) {
    return `$${(trimmed / 1_000_000_000).toFixed(2)}B`;
  }

  if (trimmed >= 1_000_000) {
    return `$${(trimmed / 1_000_000).toFixed(2)}M`;
  }

  if (trimmed >= 1_000) {
    return `$${(trimmed / 1_000).toFixed(2)}K`;
  }

  return `$${trimmed.toFixed(2)}`;
}

function formatAge(timestamp: number): string {
  const candidate = timestamp < 1_000_000_000_000 ? timestamp * 1000 : timestamp;
  const createdAt = new Date(candidate);
  const diffMs = Date.now() - createdAt.getTime();

  if (diffMs < 0) {
    return 'Just launched';
  }

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Moments ago';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatLastUpdated(date: Date | null): string {
  if (!date) return 'Awaiting data';

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) {
    return 'Updated moments ago';
  }
  if (diffMs < 3_600_000) {
    const minutes = Math.round(diffMs / 60_000);
    return `Updated ${minutes}m ago`;
  }
  if (diffMs < 86_400_000) {
    const hours = Math.round(diffMs / 3_600_000);
    return `Updated ${hours}h ago`;
  }
  return `Updated ${date.toLocaleDateString()}`;
}

export function PumpFunRecommendations({
  listings,
  isLoading,
  error,
  serverError,
  lastUpdated,
  onRefresh,
  onBuy,
}: PumpFunRecommendationsProps) {
  const showSpinner = isLoading && listings.length === 0 && !error;
  const hasListings = listings.length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.title}>Top Pump.fun tokens</Text>
          <Text style={styles.subtitle}>
            {error ? 'Unable to refresh data' : formatLastUpdated(lastUpdated)}
          </Text>
        </View>

        <TouchableOpacity
          onPress={onRefresh}
          style={styles.refreshButton}
          disabled={isLoading}
          accessibilityRole="button"
          accessibilityLabel="Refresh Pump.fun picks"
        >
          <Ionicons
            name="refresh"
            size={18}
            color={isLoading ? colors.textMuted : colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {serverError && !error && (
        <View style={styles.banner}>
          <Ionicons name="warning" size={14} color={colors.warning} />
          <Text style={styles.bannerText}>
            Showing cached data – latest refresh encountered an issue.
          </Text>
        </View>
      )}

      {showSpinner && (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Scanning Pump.fun...</Text>
        </View>
      )}

      {error && !showSpinner && (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {!error && !showSpinner && !hasListings && (
        <View style={styles.emptyState}>
          <Ionicons name="podium-outline" size={20} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No opportunities right now</Text>
          <Text style={styles.emptySubtitle}>
            Check back soon – we refresh recommendations every 30 seconds.
          </Text>
        </View>
      )}

      {listings.map((listing, index) => {
        const rank = index + 1;
        const imageUrl =
          listing.thumbnail && listing.thumbnail.length > 0
            ? listing.thumbnail
            : `https://images.pump.fun/coin-image/${listing.mint}?variant=600x600`;
        const thumbSource = { uri: imageUrl || FALLBACK_THUMBNAIL };

        return (
          <View key={listing.mint} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.thumbnailWrapper}>
                <Image
                  source={thumbSource}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
              </View>

              <View style={styles.cardTitleContainer}>
                <Text style={styles.coinName} numberOfLines={1}>
                  {listing.name}
                </Text>
                <Text style={styles.coinSymbol} numberOfLines={1}>
                  {listing.symbol}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Market cap</Text>
                <Text style={styles.metricValue}>
                  {formatUsd(listing.usdMarketCap)}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Age</Text>
                <Text style={styles.metricValue}>
                  {formatAge(listing.createdTimestamp)}
                </Text>
              </View>
            </View>

            <PressableButton
              variant="primary"
              size="medium"
              fullWidth
              onPress={() => onBuy(listing)}
              style={styles.buyButton}
            >
              Buy
            </PressableButton>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTextContainer: {
    flexShrink: 1,
  },
  title: {
    color: colors.textPrimary,
    fontFamily: 'Satoshi-Bold',
    fontSize: 18,
    marginBottom: 4,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  refreshButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(234, 179, 8, 0.12)',
    borderRadius: radii.md,
  },
  bannerText: {
    color: colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  loadingState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  errorState: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
  },
  emptyTitle: {
    color: colors.textSecondary,
    fontSize: 15,
    fontFamily: 'Satoshi-Bold',
  },
  emptySubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 18,
  },
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  thumbnailWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.surfaceElevated,
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  rankBadge: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    transform: [{ translateX: -18 }],
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.borderStrong || colors.border,
  },
  rankText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontFamily: 'Satoshi-Bold',
  },
  cardTitleContainer: {
    flex: 1,
  },
  coinName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontFamily: 'Satoshi-Bold',
  },
  coinSymbol: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 10,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusLive: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
  },
  statusCoolingDown: {
    backgroundColor: colors.surfaceElevated,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Satoshi-Medium',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  metric: {
    flex: 1,
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: 15,
    fontFamily: 'Satoshi-Bold',
    marginTop: 4,
  },
  buyButton: {
    marginTop: spacing.sm,
  },
});

