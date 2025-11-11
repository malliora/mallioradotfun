import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PriceTracker } from '../../features/wallet';
import { theme } from '@/theme/theme';

const colors = theme.colors;

export interface WalletItemProps {
  // Token identification
  tokenAddress: string; // Token mint address (unique identifier)
  tokenPfp: string; // URL for token logo
  tokenName: string; // Full token name (e.g., "Solana")
  tokenSymbol: string; // Token symbol (e.g., "SOL")
  
  // Holdings data
  holdings: number; // Amount of tokens the user holds
  holdingsValue: number; // USD value of holdings
  
  // Price data
  tokenPrice: number; // Current price per token in USD
  
  // Optional styling
  style?: any;
}

export function WalletItem({
  tokenAddress,
  tokenPfp,
  tokenName,
  tokenSymbol,
  holdings,
  holdingsValue,
  tokenPrice,
  style
}: WalletItemProps) {
  
  // Price tracking state
  const [priceColor, setPriceColor] = useState(colors.accent); // Default accent color
  
  // Force "Solana" name for wrapped SOL
  const displayName = tokenName === 'Wrapped SOL' || tokenSymbol === 'SOL' 
    ? 'Solana' 
    : tokenName;

  // Track price changes on mount and when price updates
  useEffect(() => {
    const trackPrice = async () => {
      if (tokenPrice > 0) {
        const result = await PriceTracker.updateAndComparePrice(
          tokenAddress,
          tokenPrice
        );
        setPriceColor(result.priceColor);
      }
    };
    
    trackPrice();
  }, [tokenPrice, tokenPfp, tokenSymbol]);
  
  // Format holdings amount with appropriate decimals
  const formatHoldings = (amount: number): string => {
    if (amount >= 1) {
      return amount.toLocaleString(undefined, { 
        minimumFractionDigits: 2,
        maximumFractionDigits: 6
      });
    } else {
      return amount.toLocaleString(undefined, { 
        minimumFractionDigits: 4,
        maximumFractionDigits: 8
      });
    }
  };

  // Format USD values, supporting K (thousands) and M (millions)
  const formatUSD = (value: number): string => {
    if (value >= 1_000_000) {
      return `$${(value / 1_000_000).toFixed(2)}M`;
    } else if (value >= 1_000) {
      return `$${(value / 1_000).toFixed(2)}K`;
    } else if (value >= 1) {
      return `$${value.toFixed(2)}`;
    } else {
      return `$${value.toFixed(4)}`;
    }
  };

  // Format price
  const formatPrice = (price: number): string => {
    if (price >= 1) {
      return `$${price.toFixed(2)}`;
    } else if (price >= 0.01) {
      return `$${price.toFixed(4)}`;
    } else {
      return `$${price.toFixed(8)}`;
    }
  };

  return (
    <View style={[styles.container, style]}>
      {/* Left Side: Logo + Token Info */}
      <View style={styles.leftSection}>
        {/* Token Logo */}
        {tokenPfp ? (
          <Image 
            source={{ uri: tokenPfp }} 
            style={styles.tokenLogo}
          />
        ) : (
          <View style={styles.logoPlaceholder}>
            <Text style={styles.logoPlaceholderText}>
              {tokenSymbol.charAt(0)}
            </Text>
          </View>
        )}
        
        {/* Token Info Stack */}
        <View style={styles.tokenInfo}>
          {/* Token Name */}
          <Text style={styles.tokenName} numberOfLines={1}>
            {displayName}
          </Text>
          
          {/* Holdings Amount + Symbol */}
          <Text style={styles.holdingsText} numberOfLines={1}>
            {formatHoldings(holdings)} {tokenSymbol}
          </Text>
        </View>
      </View>

      {/* Right Side: Values */}
      <View style={styles.rightSection}>
        {/* Holdings USD Value */}
        <Text style={styles.holdingsValue}>
          {formatUSD(holdingsValue)}
        </Text>
        
        {/* Token Price */}
        <View style={styles.priceRow}>
          <View style={styles.priceLabelPill}>
            <Text style={styles.priceLabel}>Price</Text>
          </View>
          <Text style={[styles.priceValue, { color: priceColor }]}>
            {formatPrice(tokenPrice)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  tokenLogo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  logoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logoPlaceholderText: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: '600',
  },
  tokenInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  tokenName: {
    fontFamily: 'Satoshi-Bold',
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  holdingsText: {
    fontFamily: 'Satoshi-Medium',
    fontSize: 12,
    color: colors.textMuted,
  },
  rightSection: {
    alignItems: 'flex-end',
    gap: 4,
  },
  holdingsValue: {
    fontFamily: 'Satoshi-Bold',
    fontSize: 16,
    color: colors.textPrimary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priceLabelPill: {
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceLabel: {
    fontFamily: 'Satoshi-Medium',
    fontSize: 10,
    color: colors.textPrimary,
  },
  priceValue: {
    fontFamily: 'Satoshi-Medium',
    fontSize: 12,
  },
});
