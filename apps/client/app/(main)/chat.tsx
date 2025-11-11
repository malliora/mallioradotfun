import React, { useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import MainShell from '@/components/layout/MainShell';
import ConversationSidebar from '@/components/sidebar/ConversationSidebar';
import RightPanel from '@/components/right-panel/RightPanel';
import { useMainShell } from '@/contexts/MainShellContext';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/contexts/WalletContext';
import { useSmartScroll } from '@/hooks/useSmartScroll';
import { MessageList } from '@/components/chat/MessageList';
import { ChatInput } from '@/components/chat/ChatInput';
import { useChatState } from '@/hooks/useChatState';
import { useActiveConversation } from '@/hooks/useActiveConversation';
import { OnboardingConversationHandler } from '@/components/chat/OnboardingConversationHandler';
import { theme } from '@/theme/theme';

type AuthUser = ReturnType<typeof useAuth>['user'];
type ChatState = ReturnType<typeof useChatState>;
type SmartScrollState = ReturnType<typeof useSmartScroll>;

interface ChatContentProps {
  readonly user: AuthUser;
  readonly conversationId: string | null;
  readonly conversationParam?: string;
  readonly walletBalance?: {
    sol?: number;
    usdc?: number;
    totalUsd?: number;
  };
  readonly chatState: ChatState;
  readonly scrollState: SmartScrollState;
}

export default function ChatScreen() {
  const { user } = useAuth();
  const { walletData } = useWallet();

  const {
    conversationId: currentConversationId,
    conversationParam,
    isLoading: isLoadingConversation,
  } = useActiveConversation({
    userId: user?.id,
  });

  const walletBalance = useMemo(() => {
    if (!walletData?.holdings) {
      return undefined;
    }

    const solHolding = walletData.holdings.find((holding) => holding.tokenSymbol === 'SOL');
    const usdcHolding = walletData.holdings.find((holding) => holding.tokenSymbol === 'USDC');

    return {
      sol: solHolding?.holdings,
      usdc: usdcHolding?.holdings,
      totalUsd: walletData.totalBalance,
    };
  }, [walletData]);

  const chatState = useChatState({
    currentConversationId,
    isLoadingConversation,
    userId: user?.id,
    walletBalance,
    userHasCompletedOnboarding: user?.hasCompletedOnboarding,
  });

  const scrollState = useSmartScroll();

  if (!user) {
    return null;
  }

  return (
    <MainShell sidebar={<ConversationSidebar />} rightPanel={<RightPanel />}>
      <ChatContent
        user={user}
        conversationId={currentConversationId}
        conversationParam={conversationParam}
        walletBalance={walletBalance}
        chatState={chatState}
        scrollState={scrollState}
      />
    </MainShell>
  );
}

const ChatContent: React.FC<ChatContentProps> = ({
  user,
  conversationId,
  conversationParam,
  walletBalance,
  chatState,
  scrollState,
}) => {
  const {
    streamState,
    liveReasoningText,
    isLoadingHistory,
    pendingMessage,
    aiMessages,
    aiError,
    aiStatus,
    regenerateMessage,
    handleSendMessage,
    stopStreaming,
    clearPendingMessage,
  } = chatState;

  const {
    scrollViewRef,
    showScrollButton,
    scrollToBottom,
    handleScroll,
    handleContentSizeChange,
  } = scrollState;

  const { isMobile, toggleSidebar, toggleRightPanel } = useMainShell();
  const router = useRouter();

  const stats = useMemo(
    () => [
      {
        id: 'sol',
        label: 'SOL',
        value: walletBalance?.sol ? walletBalance.sol.toFixed(3) : '0.000',
      },
      {
        id: 'usdc',
        label: 'USDC',
        value: walletBalance?.usdc ? walletBalance.usdc.toFixed(2) : '0.00',
      },
      {
        id: 'usd',
        label: 'Total USD',
        value: walletBalance?.totalUsd ? `$${walletBalance.totalUsd.toFixed(2)}` : '$0.00',
      },
    ],
    [walletBalance]
  );

  return (
    <View style={styles.viewport}>
      <OnboardingConversationHandler user={user} currentConversationId={conversationId} />

      <KeyboardAvoidingView
        style={styles.chatColumn}
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'web' ? undefined : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <View style={styles.messagesWrapper}>
          <MessageList
            aiMessages={aiMessages}
            aiStatus={aiStatus}
            aiError={aiError}
            streamState={streamState}
            liveReasoningText={liveReasoningText}
            isLoadingHistory={isLoadingHistory}
            regenerateMessage={regenerateMessage}
            scrollViewRef={scrollViewRef}
            onScroll={handleScroll}
            onContentSizeChange={handleContentSizeChange}
            currentConversationId={conversationId}
            conversationParam={conversationParam}
            styles={styles}
          />

          {showScrollButton ? (
            <Pressable
              onPress={scrollToBottom}
              style={styles.scrollToBottomButton}
              accessibilityRole="button"
              accessibilityLabel="Scroll to latest message"
            >
              <Ionicons name="arrow-down" size={18} color={theme.colors.textPrimary} />
            </Pressable>
          ) : null}
        </View>

        {conversationId ? (
          <ChatInput
            onSend={handleSendMessage}
            onStop={stopStreaming}
            onVoiceStart={() => console.log('Voice capture coming soon')}
            onAttachmentPress={() => console.log('Attachment coming soon')}
            disabled={false}
            hasMessages={aiMessages.length > 0}
            isStreaming={aiStatus === 'streaming'}
            pendingMessage={pendingMessage}
            onPendingMessageCleared={clearPendingMessage}
            conversationId={conversationId}
          />
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.gutter,
    paddingVertical: theme.spacing.xl,
  },
  chatColumn: {
    flex: 1,
    maxWidth: theme.layout.contentMaxWidth,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginRight: theme.spacing.lg,
  },
  iconButtonSurface: {
    marginLeft: theme.spacing.md,
    marginRight: 0,
  },
  agentIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  agentAvatarText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: '700',
  },
  agentName: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: '600',
  },
  agentSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.sm,
    marginTop: 2,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  aboutButton: {
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  aboutButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
  },
  statPill: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginRight: theme.spacing.md,
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    fontWeight: '600',
    marginTop: 4,
  },
  messagesWrapper: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    flexGrow: 1,
    paddingBottom: theme.spacing.lg,
  },
  userMessageContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: theme.spacing.lg,
  },
  assistantMessageContainer: {
    width: '100%',
    marginBottom: theme.spacing.lg,
  },
  messageBubble: {
    maxWidth: '78%',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceMuted,
  },
  userBubble: {
    backgroundColor: theme.colors.primary,
    borderTopRightRadius: theme.spacing.sm,
  },
  messageText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    lineHeight: 24,
  },
  userText: {
    color: theme.colors.textPrimary,
  },
  assistantText: {
    color: theme.colors.textPrimary,
  },
  errorContainer: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.error,
    borderRadius: theme.radii.md,
    marginTop: theme.spacing.md,
  },
  errorText: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  loadingContainer: {
    paddingVertical: theme.spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
  },
  scrollToBottomButton: {
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: theme.colors.primaryStrong,
    borderWidth: 1,
  },
  profileAvatarBorder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginRight: theme.spacing.md,
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
});
