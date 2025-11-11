import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Clipboard } from 'react-native';
import { PressableButton } from '../ui/PressableButton';
import { theme } from '@/theme/theme';

const colors = theme.colors;

interface DepositModalProps {
  visible: boolean;
  onClose: () => void;
  solanaAddress?: string;
}

export default function DepositModal({
  visible,
  onClose,
  solanaAddress
}: DepositModalProps) {
  const [addressCopied, setAddressCopied] = useState(false);

  const handleCopyAddress = async () => {
    if (solanaAddress) {
      try {
        Clipboard.setString(solanaAddress);
        setAddressCopied(true);
        setTimeout(() => setAddressCopied(false), 2000);
      } catch (error) {
        console.error('Failed to copy address:', error);
      }
    }
  };

  const formatAddress = (address: string | undefined): string => {
    if (!address) return 'Address not available';
    return `${address.slice(0, 8)}...${address.slice(-8)}`;
  };

  const isWeb = Platform.OS === 'web';

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWeb ? "fade" : "slide"}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={isWeb ? styles.webContainer : styles.mobileContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.backdrop} />
        <View style={isWeb ? styles.webContent : styles.mobileContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Money</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          
          <Text style={styles.description}>
            Transfer SOL to your wallet address below
          </Text>

          <View style={styles.addressContainer}>
            <View style={styles.addressBox}>
              <Text style={styles.addressLabel}>Your Solana Address</Text>
              <Text style={styles.addressText}>
                {formatAddress(solanaAddress)}
              </Text>
              <PressableButton 
                variant="ghost"
                size="small"
                onPress={handleCopyAddress}
                icon={
                  <Ionicons 
                    name={addressCopied ? "checkmark" : "copy-outline"} 
                    size={16} 
                    color={addressCopied ? "#00D4AA" : "#4A9EFF"} 
                  />
                }
                style={styles.copyButton}
                textStyle={addressCopied ? styles.copiedText : styles.copyButtonText}
              >
                {addressCopied ? "Copied!" : "Copy Address"}
              </PressableButton>
            </View>
          </View>

          <View style={styles.instructionBox}>
            <Ionicons name="information-circle-outline" size={20} color="#4A9EFF" />
            <Text style={styles.instructionText}>
              Send SOL from any external Solana wallet to this address. Funds will appear in your wallet shortly after confirmation.
            </Text>
          </View>

          <PressableButton 
            fullWidth
            onPress={onClose}
            style={styles.doneButton}
            textStyle={styles.doneButtonText}
          >
            Done
          </PressableButton>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Mobile container (bottom sheet)
  mobileContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // Web container (center modal)
  webContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    ...(Platform.OS === 'web' && {
      backdropFilter: 'blur(4px)',
    }),
  },
  // Mobile content (bottom sheet style)
  mobileContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  // Web content (center modal style)
  webContent: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 32,
    width: '100%',
    maxWidth: 400,
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  description: {
    fontSize: 16,
    color: colors.textMuted,
    marginBottom: 24,
  },
  addressContainer: {
    marginBottom: 24,
  },
  addressBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  addressLabel: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 8,
  },
  addressText: {
    fontSize: 16,
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  copyButton: {
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    borderRadius: 8,
  },
  copyButtonText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },
  copiedText: {
    color: colors.success,
  },
  instructionBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    alignItems: 'flex-start',
    gap: 12,
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
  doneButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
  },
  doneButtonText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
});
