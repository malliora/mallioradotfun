import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/theme/theme';

interface AgentDraft {
  readonly name: string;
  readonly persona: string;
  readonly objective: string;
  readonly riskProfile: 'conservative' | 'balanced' | 'degen';
  readonly markets: string;
}

const defaultDraft: AgentDraft = {
  name: 'Malliora Nova',
  persona: 'Savvy memecoin scout with contrarian instincts.',
  objective: 'Surface high-upside Solana memecoins before they trend.',
  riskProfile: 'balanced',
  markets: 'Solana memecoins under $50M market cap',
};

export default function CreateAgentScreen() {
  const router = useRouter();
  const [draft, setDraft] = useState<AgentDraft>(defaultDraft);
  const { width } = useWindowDimensions();
  const isMobile = width < theme.layout.mobileBreakpoint;

  const riskOptions: AgentDraft['riskProfile'][] = ['conservative', 'balanced', 'degen'];

  const previewHighlights = useMemo(
    () => [
      {
        id: 'objective',
        label: 'Objective',
        value: draft.objective,
      },
      {
        id: 'persona',
        label: 'Voice & Persona',
        value: draft.persona,
      },
      {
        id: 'markets',
        label: 'Focus',
        value: draft.markets,
      },
    ],
    [draft]
  );

  const handleChange = <K extends keyof AgentDraft>(key: K, value: AgentDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.pageTitle}>Design your trading agent</Text>
            <Text style={styles.pageSubtitle}>
            Configure a custom Malliora agent that scouts, evaluates, and trades memecoins on
              your behalf.
            </Text>
          </View>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Back to chat"
          >
            <Ionicons name="arrow-back" size={18} color={theme.colors.textSecondary} />
            <Text style={styles.backButtonText}>Back to chat</Text>
          </Pressable>
        </View>

        <View style={[styles.grid, isMobile && styles.gridMobile]}>
          <View style={[styles.formColumn, isMobile && styles.formColumnMobile]}>
            <SectionTitle title="Identity" description="Define how your agent presents itself." />

            <FormField label="Agent name" description="Shown in chat and saved agents list.">
              <TextInput
                style={styles.input}
                value={draft.name}
                onChangeText={(value) => handleChange('name', value)}
                placeholder="Malliora Nova"
                placeholderTextColor={theme.colors.textMuted}
              />
            </FormField>

            <FormField label="Persona" description="Tone, energy, and personality cues.">
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                multiline
                value={draft.persona}
                onChangeText={(value) => handleChange('persona', value)}
                placeholder="Ultra-curious, data-obsessed, and human-friendly."
                placeholderTextColor={theme.colors.textMuted}
              />
            </FormField>

            <SectionTitle title="Trading focus" description="Tell Malliora what success looks like." />

            <FormField label="Primary objective" description="The mission your agent always optimizes for.">
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                multiline
                value={draft.objective}
                onChangeText={(value) => handleChange('objective', value)}
                placeholder="Find catalysts, wallets, and catalysts for early-stage memecoins."
                placeholderTextColor={theme.colors.textMuted}
              />
            </FormField>

            <FormField label="Markets" description="Chains, token filters, and watchlists.">
              <TextInput
                style={styles.input}
                value={draft.markets}
                onChangeText={(value) => handleChange('markets', value)}
                placeholder="Solana low-cap memecoins"
                placeholderTextColor={theme.colors.textMuted}
              />
            </FormField>

            <FormField label="Risk appetite" description="Adjust how aggressive the agent acts.">
              <View style={styles.riskRow}>
                {riskOptions.map((option) => {
                  const isActive = draft.riskProfile === option;
                  return (
                    <Pressable
                      key={option}
                      style={[styles.riskPill, isActive && styles.riskPillActive]}
                      onPress={() => handleChange('riskProfile', option)}
                      accessibilityRole="button"
                      accessibilityLabel={`Set risk profile to ${option}`}
                    >
                      <Text style={[styles.riskPillLabel, isActive && styles.riskPillLabelActive]}>
                        {option.charAt(0).toUpperCase() + option.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </FormField>

            <Pressable
              style={styles.submitButton}
              accessibilityRole="button"
              accessibilityLabel="Save agent"
              onPress={() => console.log('Agent saved', draft)}
            >
              <Text style={styles.submitButtonText}>Save agent</Text>
            </Pressable>
          </View>

          <View style={[styles.previewColumn, isMobile && styles.previewColumnMobile]}>
            <Text style={styles.previewTitle}>Live preview</Text>
            <View style={styles.previewCard}>
              <View style={styles.previewAvatar}>
                <Text style={styles.previewAvatarText}>{draft.name.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={styles.previewName}>{draft.name}</Text>
              <Text style={styles.previewTag}>{draft.riskProfile.toUpperCase()} RISK</Text>

              {previewHighlights.map((item) => (
                <View key={item.id} style={styles.previewHighlight}>
                  <Text style={styles.previewHighlightLabel}>{item.label}</Text>
                  <Text style={styles.previewHighlightValue}>{item.value}</Text>
                </View>
              ))}

              <View style={styles.previewFooter}>
                <Ionicons name="sparkles" size={16} color={theme.colors.primary} />
                <Text style={styles.previewFooterText}>
                  Malliora will bootstrap prompts and tools based on your settings.
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface FormFieldProps {
  readonly label: string;
  readonly description?: string;
  readonly children: React.ReactNode;
}

const FormField: React.FC<FormFieldProps> = ({ label, description, children }) => {
  return (
    <View style={styles.formField}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {description ? <Text style={styles.fieldDescription}>{description}</Text> : null}
      {children}
    </View>
  );
};

const SectionTitle: React.FC<{ title: string; description?: string }> = ({ title, description }) => (
  <View style={styles.sectionTitleWrapper}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {description ? <Text style={styles.sectionDescription}>{description}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  container: {
    paddingHorizontal: theme.spacing.gutter,
    paddingVertical: theme.spacing.xl,
    maxWidth: 1200,
    alignSelf: 'center',
  },
  containerMobile: {
    paddingHorizontal: theme.spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  pageTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xxl,
    fontWeight: '700',
  },
  pageSubtitle: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
    fontSize: theme.typography.sizes.md,
    maxWidth: 620,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: theme.radii.pill,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    borderColor: theme.colors.border,
    borderWidth: 1,
    backgroundColor: theme.colors.surface,
  },
  backButtonText: {
    color: theme.colors.textSecondary,
    marginLeft: theme.spacing.sm,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gridMobile: {
    flexDirection: 'column',
  },
  formColumn: {
    flex: 1,
    marginRight: theme.spacing.gutter,
  },
  formColumnMobile: {
    marginRight: 0,
  },
  previewColumn: {
    width: 360,
  },
  previewColumnMobile: {
    width: '100%',
    marginTop: theme.spacing.xl,
  },
  sectionTitleWrapper: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: '600',
  },
  sectionDescription: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    fontSize: theme.typography.sizes.sm,
  },
  formField: {
    marginBottom: theme.spacing.xl,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  fieldDescription: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
    fontSize: theme.typography.sizes.sm,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderColor: theme.colors.border,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: Platform.select({ ios: theme.spacing.md, default: theme.spacing.sm }),
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
  },
  inputMultiline: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  riskRow: {
    flexDirection: 'row',
    marginTop: theme.spacing.sm,
  },
  riskPill: {
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.pill,
    borderColor: theme.colors.border,
    borderWidth: 1,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
  },
  riskPillActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primaryStrong,
  },
  riskPillLabel: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.sm,
  },
  riskPillLabelActive: {
    color: theme.colors.textPrimary,
  },
  submitButton: {
    alignSelf: 'flex-start',
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.gutter,
    paddingVertical: theme.spacing.sm,
    borderColor: theme.colors.primaryStrong,
    borderWidth: 1,
  },
  submitButtonText: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontSize: theme.typography.sizes.md,
  },
  previewTitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: theme.spacing.sm,
  },
  previewCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.gutter,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  previewAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  previewAvatarText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xl,
    fontWeight: '700',
  },
  previewName: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xl,
    fontWeight: '600',
  },
  previewTag: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  previewHighlight: {
    borderTopColor: theme.colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  previewHighlightLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  previewHighlightValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    marginTop: theme.spacing.xs,
  },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  previewFooterText: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.sm,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
});

