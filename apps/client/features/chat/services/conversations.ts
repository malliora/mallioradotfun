import { storage, SECURE_STORAGE_KEYS } from '../../../lib/storage';
import { supabase } from '../../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';
import type {
  AgentProfile,
  AgentWorkflowState,
  AgentRiskParameters,
} from '@darkresearch/mallory-shared';

const LAST_CONVERSATION_KEY = 'mallory_last_conversation_timestamp';
const GLOBAL_TOKEN_ID = '00000000-0000-0000-0000-000000000000'; // All zeros UUID for global conversations

export interface ConversationData {
  conversationId: string;
  shouldGreet: boolean;
  agent?: AgentProfile;
  agentStatus?: string;
  workflowState?: AgentWorkflowState;
}

export interface AgentProfileInput extends AgentProfile {
  status?: string;
}

interface CreateConversationOptions {
  userId?: string;
  agent?: AgentProfileInput;
  workflow?: AgentWorkflowState;
  metadata?: Record<string, any>;
}

const DEFAULT_AGENT_PROFILE: AgentProfileInput = {
  name: 'Navigator',
  strategy: 'Solana memecoin scout leveraging Nansen whale flows',
  personality: 'Confident, data-driven strategist with playful edge',
  focusTokens: ['Pump.fun launches', 'High-velocity SOL memecoins'],
  riskTolerance: 0.05,
  stopLoss: 0.15,
  takeProfit: 2.5,
  goal: 'Identify asymmetric upside trades on emerging Solana tokens',
  status: 'active',
};

function sanitizeAgentProfile(agent: AgentProfileInput): AgentProfile {
  const { status: _status, ...profile } = agent;
  return profile;
}

function buildWorkflowState(workflow?: AgentWorkflowState): AgentWorkflowState {
  if (!workflow) {
    return {};
  }
  return workflow;
}

function buildMetadata(agent: AgentProfileInput, metadata?: Record<string, any>) {
  const base = {
    summary_title: agent.name,
    strategy: agent.strategy,
    personality: agent.personality,
    focus_tokens: agent.focusTokens,
    goal: agent.goal,
  };
  return {
    ...base,
    ...(metadata || {}),
  };
}

function buildInsertPayload(
  conversationId: string,
  userId: string,
  agent: AgentProfileInput,
  workflow?: AgentWorkflowState,
  metadata?: Record<string, any>
) {
  return {
    id: conversationId,
    title: agent.name,
    token_ca: GLOBAL_TOKEN_ID,
    user_id: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    metadata: buildMetadata(agent, metadata),
    agent_name: agent.name,
    agent_profile: sanitizeAgentProfile(agent),
    agent_status: agent.status ?? 'active',
    agent_goal: agent.goal ?? null,
    workflow_state: buildWorkflowState(workflow),
  };
}

// Create conversation via client-side Supabase (with RLS protection)
async function createConversationDirectly(
  conversationId: string,
  userId: string,
  agent: AgentProfileInput,
  workflow?: AgentWorkflowState,
  metadata?: Record<string, any>
): Promise<boolean> {
  try {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🎯 [CREATE CONVERSATION] Starting conversation creation');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('[createConversation] Starting with conversationId:', conversationId);
    
    // First, let's check the current auth state
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    console.log('[createConversation] Current session state:', {
      hasSession: !!session,
      hasUser: !!session?.user,
      userId: session?.user?.id,
      isExpired: session && session.expires_at ? new Date() > new Date(session.expires_at * 1000) : 'no session',
      sessionError
    });
    
    // Test if we can read from conversations table (to verify RLS is working)
    if (session?.user?.id) {
      console.log('[createConversation] Testing SELECT permission on conversations table...');
      const { data: testData, error: testError } = await supabase
        .from('conversations')
        .select('id')
        .eq('user_id', session.user.id)
        .limit(1);
      
      console.log('[createConversation] SELECT test result:', {
        canRead: !testError,
        testError: testError?.message,
        testErrorCode: testError?.code,
        foundConversations: testData?.length || 0
      });
    }
    
    // Use provided userId if available, otherwise get from Supabase auth
    let authUser;
    if (userId) {
      console.log('[createConversation] Using provided userId:', userId);
      authUser = { id: userId };
    } else {
      console.log('[createConversation] Getting authenticated user from Supabase...');
      
      // Try with a timeout to avoid hanging
      const authPromise = supabase.auth.getUser();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Auth timeout')), 5000)
      );
      
      try {
        const { data: { user } } = await Promise.race([authPromise, timeoutPromise]) as any;
        authUser = user;
        console.log('[createConversation] Auth user result:', authUser ? 'found' : 'not found');
      } catch (error) {
        console.error('[createConversation] Auth error or timeout:', error);
        
        // Try alternative: get session instead
        console.log('[createConversation] Trying getSession as fallback...');
        try {
          const { data: { session } } = await supabase.auth.getSession();
          authUser = session?.user;
          console.log('[createConversation] Session user result:', authUser ? 'found' : 'not found');
        } catch (sessionError) {
          console.error('[createConversation] Session error:', sessionError);
          return false;
        }
      }
    }
    
    if (!authUser?.id) {
      console.error('❌ [createConversation] No authenticated user found after all attempts');
      return false;
    }
    
    // Skip existence check since UUIDs are unique and INSERT will handle conflicts gracefully
    console.log('[createConversation] Creating conversation directly (no existence check needed with UUIDs)');
    
    // Create new conversation with explicit user_id
    console.log('[createConversation] Preparing INSERT with data:', {
      id: conversationId,
      title: 'mallory-global',
      token_ca: GLOBAL_TOKEN_ID,
      user_id: authUser.id,
      authUserObject: authUser
    });
    
    console.log('[createConversation] Calling Supabase INSERT...');
    const insertStartTime = Date.now();
    
    const insertPayload = buildInsertPayload(
      conversationId,
      authUser.id,
      agent,
      workflow,
      metadata
    );

    const { data, error } = await supabase
      .from('conversations')
      .insert(insertPayload)
      .select();
    
    const insertDuration = Date.now() - insertStartTime;
    console.log(`[createConversation] INSERT completed in ${insertDuration}ms`);
    
    if (error) {
      // If it's a duplicate key error, that's fine - conversation exists
      if (error.code === '23505') {
        console.log('⚠️ [createConversation] Conversation already exists (race condition - OK)');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        return true;
      }
      console.error('❌ [createConversation] Failed to create conversation:', {
        error,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      });
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      return false;
    }
    
    console.log('✅ [createConversation] Successfully created conversation in database!');
    console.log('[createConversation] Inserted data:', {
      conversationId,
      insertedData: data
    });
    
    // NOTE: Broadcast is now handled by database trigger (migration 089)
    // No need for manual broadcast anymore
    console.log('📡 [BROADCAST] Database trigger will handle broadcasting this INSERT');
    console.log('📡 [BROADCAST] Skipping manual broadcast (handled by handle_conversations_changes trigger)');
    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    return true;
  } catch (error) {
    console.error('❌ [createConversation] Error creating conversation directly:', error);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return false;
  }
}

// Create conversation via client-side Supabase with custom metadata
async function createConversationWithMetadata(
  conversationId: string,
  userId: string,
  agent: AgentProfileInput,
  workflow: AgentWorkflowState | undefined,
  metadata: Record<string, any>
): Promise<boolean> {
  try {
    console.log('[createConversationWithMetadata] Creating conversation with metadata:', {
      conversationId,
      userId,
      metadata
    });

    const insertPayload = buildInsertPayload(
      conversationId,
      userId,
      agent,
      workflow,
      metadata
    );

    const { data, error } = await supabase
      .from('conversations')
      .insert(insertPayload)
      .select();
    
    if (error) {
      if (error.code === '23505') {
        console.log('[createConversationWithMetadata] Conversation already exists (race condition)');
        return true;
      }
      console.error('[createConversationWithMetadata] Failed to create conversation:', error);
      return false;
    }
    
    console.log('[createConversationWithMetadata] Successfully created conversation with metadata');
    
    // NOTE: Broadcast is now handled by database trigger (migration 089)
    // No need for manual broadcast anymore
    console.log('📡 [BROADCAST] Database trigger will handle broadcasting this INSERT');
    console.log('📡 [BROADCAST] Skipping manual broadcast (handled by handle_conversations_changes trigger)');
    
    return true;
  } catch (error) {
    console.error('Error creating conversation with metadata:', error);
    return false;
  }
}

// Explicitly create a new conversation (when user clicks "Create agent")
export async function createNewConversation(
  options: CreateConversationOptions = {}
): Promise<ConversationData> {
  try {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🆕 [NEW CONVERSATION] Starting new conversation creation flow');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    const newConversationId = uuidv4();
    const now = Date.now();

    console.log('📝 Generated conversation ID:', newConversationId);

    let authUserId = options.userId;
    if (!authUserId) {
      console.log('🔍 Getting userId from Supabase auth...');
      const { data: { user } } = await supabase.auth.getUser();
      authUserId = user?.id ?? undefined;
      console.log('✅ Got userId:', authUserId);
    }

    if (!authUserId) {
      throw new Error('No user ID available for conversation creation');
    }

    const agentProfile = options.agent ?? DEFAULT_AGENT_PROFILE;
    const workflowState = options.workflow;
    const metadata = options.metadata;

    console.log('📝 Creating conversation in Supabase (with retry logic)...');
    let success = false;
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts && !success) {
      attempts += 1;
      console.log(`🔄 Attempt ${attempts}/${maxAttempts} to create conversation in Supabase`);

      if (metadata) {
        console.log('📋 Creating with provided metadata overrides');
        success = await createConversationWithMetadata(
          newConversationId,
          authUserId,
          agentProfile,
          workflowState,
          metadata
        );
      } else {
        console.log('📋 Creating with default agent metadata');
        success = await createConversationDirectly(
          newConversationId,
          authUserId,
          agentProfile,
          workflowState
        );
      }

      if (!success && attempts < maxAttempts) {
        console.warn(`⚠️ Attempt ${attempts} failed, retrying...`);
        await new Promise((resolve) => setTimeout(resolve, 500 * attempts));
      }
    }

    if (!success) {
      console.error('❌ CRITICAL: Failed to create conversation in Supabase after all attempts. Messages will not be saved!');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      throw new Error('Failed to create conversation in database after retries');
    }

    console.log('✅✅✅ SUCCESS! Conversation created in Supabase database!');
    console.log('✅ Conversation ID:', newConversationId);

    console.log('💾 Storing conversation ID in local storage...');
    await storage.persistent.setItem(SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID, newConversationId);
    await storage.session.setItem(LAST_CONVERSATION_KEY, now.toString());
    console.log('✅ Stored conversation ID in local storage');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🎉 CONVERSATION CREATION COMPLETE! Ready to send messages.');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    return {
      conversationId: newConversationId,
      shouldGreet: true,
      agent: sanitizeAgentProfile(agentProfile),
      agentStatus: agentProfile.status ?? 'active',
      workflowState: buildWorkflowState(workflowState),
    };
  } catch (error) {
    console.error('❌ CRITICAL ERROR creating new conversation:', error);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    throw error;
  }
}

// Create an onboarding conversation for first-time users
export async function createOnboardingConversation(userId?: string): Promise<ConversationData> {
  console.log('📝 Creating onboarding conversation');
  return createNewConversation({
    userId,
    metadata: { is_onboarding: true },
    agent: {
      ...DEFAULT_AGENT_PROFILE,
      name: 'Onboarding Guide',
      strategy: 'Guide the user through Malliora setup and explain trading features',
      personality: 'Supportive, clear, and patient mentor',
      goal: 'Help the user understand how to create and use specialized trading agents',
    },
  });
}

// Backwards-compatible alias
export const getCurrentOrCreateConversation = getExistingConversation;

// Get current conversation or load most recent from history (does not auto-create)
export async function getExistingConversation(
  userId?: string,
  existingConversations?: Array<{ id: string; updated_at: string }>
): Promise<ConversationData | null> {
  try {
    // Check if we already have an active conversation stored
    const currentConversationId = await storage.persistent.getItem(SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID);
    
    if (currentConversationId) {
      console.log('📱 Using stored active conversation:', currentConversationId);
      await storage.session.setItem(LAST_CONVERSATION_KEY, Date.now().toString());
      return {
        conversationId: currentConversationId,
        shouldGreet: false,
      };
    }
    
    // No active conversation stored - find most recent or create new
    console.log('📱 No active conversation stored, finding most recent or creating new...');
    
    // Try to use existing conversations from context (faster, no DB query)
    if (existingConversations && existingConversations.length > 0) {
      const mostRecentConversation = existingConversations[0]; // Already sorted by updated_at DESC
      console.log('📱 Found existing conversations (from context), using most recent:', mostRecentConversation.id);
      
      await storage.persistent.setItem(SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID, mostRecentConversation.id);
      await storage.session.setItem(LAST_CONVERSATION_KEY, Date.now().toString());
      
      return {
        conversationId: mostRecentConversation.id,
        shouldGreet: false,
      };
    }
    
    // No conversations from context - query database as fallback
    console.log('📱 No conversations from context, querying database...');
    
    // Get user ID for database query
    let authUserId = userId;
    if (!authUserId) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        authUserId = user?.id;
      } catch (error) {
        console.error('Error getting auth user for conversation check:', error);
      }
    }
    
    if (!authUserId) {
      console.error('No user ID available for conversation history check');
      throw new Error('Missing user ID while loading existing conversation');
    }
    
    // Query for most recent conversation
    const { data: existingConversationsFromDB, error } = await supabase
      .from('conversations')
      .select('id, updated_at')
      .eq('user_id', authUserId)
      .eq('token_ca', GLOBAL_TOKEN_ID)
      .order('updated_at', { ascending: false })
      .limit(1);
    
    if (error) {
      console.error('Error checking conversation history:', error);
      throw error;
    }
    
    if (existingConversationsFromDB && existingConversationsFromDB.length > 0) {
      const mostRecentConversation = existingConversationsFromDB[0];
      console.log('📱 Found existing conversations (from DB), using most recent:', mostRecentConversation.id);
      
      await storage.persistent.setItem(SECURE_STORAGE_KEYS.CURRENT_CONVERSATION_ID, mostRecentConversation.id);
      await storage.session.setItem(LAST_CONVERSATION_KEY, Date.now().toString());
      
      return {
        conversationId: mostRecentConversation.id,
        shouldGreet: false,
      };
    }
    
    console.log('📱 No existing conversations found for user.');
    return null;
  } catch (error) {
    console.error('Error getting current conversation:', error);
    return null;
  }
}
