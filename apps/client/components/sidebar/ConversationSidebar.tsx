import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/theme/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useChatHistoryData } from '@/hooks/useChatHistoryData';
import { useActiveConversationContext } from '@/contexts/ActiveConversationContext';
import { storage, SECURE_STORAGE_KEYS } from '@/lib/storage';
import { createNewConversation, type AgentProfileInput } from '@/features/chat/services/conversations';
import { useMainShell } from '@/contexts/MainShellContext';

const defaultStrategyDescription = 'High-conviction Solana trading agent';

export function ConversationSidebar() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { conversationId, setConversationId } = useActiveConversationContext();
  const { isMobile, toggleSidebar, closeSidebar } = useMainShell();

  const { conversations, isLoading, refresh } = useChatHistoryData(user?.id);

  const [isModalVisible, setModalVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [strategy, setStrategy] = useState('');
  const [personality, setPersonality] = useState('');
  const [goal, setGoal] = useState('');
  const [focusTokens, setFocusTokens] = useState('');
  const [riskTolerance, setRiskTolerance] = useState('0.10');
  const [stopLoss, setStopLoss] = useState('0.20');
  const [takeProfit, setTakeProfit] = useState('3.0');
  const [showLogout, setShowLogout] = useState(false);

  const userInitials = useMemo(() => {
    const source = (user?.displayName || user?.email || '').trim();
    if (!source) return '??';
    const parts = source.split(/\s+/);
    if (parts.length === 1) {
      return source.slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [user?.displayName, user?.email]);

  const agentConversations = useMemo(() => {
    return conversations
      .filter((conv) => conv.agent_name)
      .sort(
        (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
  }, [conversations]);

  const handleConversationPress = async (id: string) => {
    await storage.persistent.setItem(SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID, id);
    setConversationId(id);
    router.push(`/(main)/chat?conversationId=${id}` as never);
    closeSidebar();
  };

  const resetForm = () => {
    setAgentName('');
    setStrategy('');
    setPersonality('');
    setGoal('');
    setFocusTokens('');
    setRiskTolerance('0.10');
    setStopLoss('0.20');
    setTakeProfit('3.0');
  };

  const closeModal = () => {
    if (isSaving) return;
    setModalVisible(false);
    resetForm();
  };

  const parseNumber = (value: string | undefined): number | undefined => {
    if (!value?.length) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  const handleCreateAgent = async () => {
    if (!user?.id || isSaving) {
      return;
    }

    const trimmedName = agentName.trim();
    const agentProfile: AgentProfileInput = {
      name: trimmedName || 'Custom Agent',
      strategy: strategy.trim() || defaultStrategyDescription,
      personality: personality.trim() || undefined,
      focusTokens: focusTokens
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
      riskTolerance: parseNumber(riskTolerance),
      stopLoss: parseNumber(stopLoss),
      takeProfit: parseNumber(takeProfit),
      goal: goal.trim() || undefined,
      status: 'active',
    };

    try {
      setIsSaving(true);
      const { conversationId: newConversationId } = await createNewConversation({
        userId: user.id,
        agent: agentProfile,
      });

      await storage.persistent.setItem(
        SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID,
        newConversationId
      );
      setConversationId(newConversationId);
      resetForm();
      setModalVisible(false);
      router.push(`/(main)/chat?conversationId=${newConversationId}` as never);
      closeSidebar();
      await refresh();
    } catch (error) {
      console.error('Error creating agent conversation', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      logout();
      setConversationId(null);
      closeSidebar();
      setModalVisible(false);
      resetForm();
      setShowLogout(false);

    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.brandLabel}>Malliora Agents</Text>
          <Text style={styles.brandSubLabel}>Build your trading lineup</Text>
        </View>
        {isMobile ? (
          <Pressable
            onPress={toggleSidebar}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Close sidebar"
          >
            <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => setModalVisible(true)}
          style={[styles.actionButton, styles.primaryAction, styles.createAgentButton]}
          accessibilityRole="button"
          accessibilityLabel="Create agent"
        >
          <Ionicons
            name="sparkles"
            size={18}
            color={theme.colors.textPrimary}
            style={styles.actionIcon}
          />
          <Text style={styles.actionTextPrimary}>Create Agent</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>Active Agents</Text>
          <Text style={styles.sectionCount}>{agentConversations.length}</Text>
        </View>

        {agentConversations.length === 0 && !isLoading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>No agents yet</Text>
            <Text style={styles.emptyStateSubtitle}>
              Tap “Create Agent” to craft your first trading teammate.
            </Text>
          </View>
        ) : null}

        {agentConversations.map((conversation) => {
          const isActive = conversation.id === conversationId;
          const updatedAt = new Date(conversation.updated_at);
          const formattedDate = updatedAt.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          });
          const profile = conversation.agent_profile;

          return (
            <Pressable
              key={conversation.id}
              onPress={() => handleConversationPress(conversation.id)}
              style={[styles.agentCard, isActive && styles.agentCardActive]}
              accessibilityRole="button"
              accessibilityLabel={`Open ${conversation.agent_name} agent`}
            >
              <View style={styles.agentMeta}>
                <View style={styles.agentTitleRow}>
                  <Text style={styles.agentName}>
                    {conversation.agent_name ?? 'Unnamed Agent'}
                  </Text>
                  {conversation.agent_status ? (
                    <Text style={styles.agentStatusBadge}>{conversation.agent_status}</Text>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.agentDescription}>
                  {profile?.strategy || defaultStrategyDescription}
                </Text>
                <View style={styles.agentFooterRow}>
                  <Text style={styles.agentMetaText}>
                    Risk: {(profile?.riskTolerance ?? 0.1) * 100}%
                  </Text>
                  <Text style={styles.agentMetaText}>Updated {formattedDate}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {user ? (
        <View style={styles.userFooter}>
          {showLogout ? (
            <Pressable
              onPress={handleLogout}
              style={styles.userFooterLogout}
              accessibilityRole="button"
              accessibilityLabel="Log out"
            >
              <Ionicons name="log-out-outline" size={16} color={theme.colors.textPrimary} />
              <Text style={styles.userFooterLogoutText}>Log out</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={styles.userFooterCard}
            onPress={() => setShowLogout((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Account options"
          >
            {user.profilePicture ? (
              <Image
                source={{ uri: user.profilePicture }}
                style={styles.userFooterAvatar}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.userFooterFallback}>
                <Text style={styles.userFooterInitials}>{userInitials}</Text>
              </View>
            )}
            <View style={styles.userFooterMeta}>
              <Text style={styles.userFooterEmail}>{user.email || 'Signed in'}</Text>
            </View>
            <Ionicons
              name={showLogout ? 'chevron-up' : 'chevron-forward'}
              size={16}
              color={theme.colors.textSecondary}
            />
          </Pressable>
        </View>
      ) : null}

      <Modal
        animationType="fade"
        transparent
        visible={isModalVisible}
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={Keyboard.dismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss keyboard"
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalContainer}
          >
            <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Create Trading Agent</Text>
                  <Pressable
                    onPress={closeModal}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityLabel="Close create agent modal"
                  >
                    <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.modalForm}
                  contentContainerStyle={styles.modalFormContent}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Agent Name</Text>
                    <TextInput
                      value={agentName}
                      onChangeText={setAgentName}
                      placeholder="Degen Dave"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Strategy</Text>
                    <TextInput
                      value={strategy}
                      onChangeText={setStrategy}
                      placeholder="High-risk memecoins only"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Personality</Text>
                    <TextInput
                      value={personality}
                      onChangeText={setPersonality}
                      placeholder="Aggressive, YOLO trader"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Goal</Text>
                    <TextInput
                      value={goal}
                      onChangeText={setGoal}
                      placeholder="5x portfolio growth this weekend"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Focus Tokens</Text>
                    <TextInput
                      value={focusTokens}
                      onChangeText={setFocusTokens}
                      placeholder="pump.fun launches, smart money inflows"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                    <Text style={styles.helperText}>Comma-separated list (optional)</Text>
                  </View>

                  <View style={styles.dualRow}>
                    <View style={styles.dualInputGroup}>
                      <Text style={styles.inputLabel}>Risk Tolerance</Text>
                      <TextInput
                        value={riskTolerance}
                        onChangeText={setRiskTolerance}
                        placeholder="0.10"
                        keyboardType="decimal-pad"
                        placeholderTextColor={theme.colors.textMuted}
                        style={styles.textInput}
                      />
                      <Text style={styles.helperText}>Portion of capital per trade</Text>
                    </View>
                    <View style={styles.dualInputGroup}>
                      <Text style={styles.inputLabel}>Take Profit</Text>
                      <TextInput
                        value={takeProfit}
                        onChangeText={setTakeProfit}
                        placeholder="3.0"
                        keyboardType="decimal-pad"
                        placeholderTextColor={theme.colors.textMuted}
                        style={styles.textInput}
                      />
                      <Text style={styles.helperText}>Target multiple</Text>
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Stop Loss</Text>
                    <TextInput
                      value={stopLoss}
                      onChangeText={setStopLoss}
                      placeholder="0.20"
                      keyboardType="decimal-pad"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.textInput}
                    />
                    <Text style={styles.helperText}>Loss threshold (decimal)</Text>
                  </View>
                </ScrollView>

                <Pressable
                  onPress={handleCreateAgent}
                  style={[styles.submitButton, isSaving && styles.submitButtonDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Save agent"
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color={theme.colors.textPrimary} />
                  ) : (
                    <Text style={styles.submitButtonText}>Launch Agent</Text>
                  )}
                </Pressable>
              </View>
            </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  brandLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontFamily: theme.typography.fontFamilyAlt,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  brandSubLabel: {
    color: theme.colors.textMuted,
    marginTop: 4,
    fontSize: theme.typography.sizes.sm,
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
  actionsRow: {
    flexDirection: 'column',
    marginBottom: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    borderWidth: 1,
    justifyContent: 'center',
  },
  createAgentButton: {
    marginBottom: theme.spacing.xs,
  },
  primaryAction: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primaryStrong,
  },
  secondaryAction: {
    backgroundColor: theme.colors.inputBackground,
    borderColor: theme.colors.border,
  },
  actionIcon: {
    marginRight: theme.spacing.sm,
  },
  actionTextPrimary: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    fontWeight: '600',
  },
  actionTextSecondary: {
    color: theme.colors.primary,
    fontSize: theme.typography.sizes.md,
    fontWeight: '600',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  sectionLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  sectionCount: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.sm,
  },
  emptyState: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.md,
    borderColor: theme.colors.border,
    borderWidth: 1,
    padding: theme.spacing.lg,
    marginTop: theme.spacing.sm,
  },
  emptyStateTitle: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.md,
  },
  emptyStateSubtitle: {
    color: theme.colors.textMuted,
    marginTop: 4,
    fontSize: theme.typography.sizes.sm,
  },
  agentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginBottom: theme.spacing.sm,
  },
  agentCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.inputBackground,
  },
  agentAvatar: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.lg,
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
  agentMeta: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  agentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  agentName: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    fontWeight: '600',
  },
  agentStatusBadge: {
    color: theme.colors.accent,
    fontSize: theme.typography.sizes.xs,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  agentDescription: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.sm,
  },
  agentFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  agentMetaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: Platform.OS === 'web' ? theme.spacing.lg : 0,
  },
  modalContainer: {
    width: '100%',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    maxHeight: '90%',
    width: Platform.OS === 'web' ? 720 : '100%',
    maxWidth: 720,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: '600',
  },
  modalForm: {
    flex: 1,
  },
  modalFormContent: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  inputGroup: {
    gap: theme.spacing.xs,
  },
  inputLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: theme.colors.inputBackground,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: Platform.OS === 'ios' ? theme.spacing.md : theme.spacing.sm,
    color: theme.colors.textPrimary,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.xs,
  },
  dualRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  dualInputGroup: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  submitButton: {
    backgroundColor: theme.colors.primaryStrong,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    fontWeight: '600',
  },
  userFooter: {
    marginTop: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  userFooterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  userFooterAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: theme.spacing.sm,
  },
  userFooterFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  userFooterInitials: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  userFooterMeta: {
    flex: 1,
  },
  userFooterEmail: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  userFooterHint: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.xs,
  },
  userFooterLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  userFooterLogoutText: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.sm,
  },
});

export default ConversationSidebar;

