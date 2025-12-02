/**
 * ClipFast Agent Client
 * 
 * Handles communication with the ClipFast Search and License agents.
 */

// Agent names
export const AGENTS = {
  SEARCH: 'clipfast-search',
  LICENSE: 'clipfast-license',
} as const;

type AgentName = typeof AGENTS[keyof typeof AGENTS];

// Check if we're in development mode
export function isDevMode(): boolean {
  return process.env.AGENT_MODE === 'dev' || process.env.NODE_ENV === 'development';
}

// Get agent configuration
function getAgentConfig() {
  const baseUrl = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                  'https://agentex.agentex.azure.workspace.egp.scale.com';
  const apiKey = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY;
  const accountId = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID;
  
  return { baseUrl, apiKey, accountId };
}

// Generic agent call function
export async function callAgent<T>(
  agentName: AgentName,
  endpoint: string,
  payload: Record<string, unknown>
): Promise<{ success: boolean; data?: T; error?: string; _via?: string }> {
  const { baseUrl, apiKey, accountId } = getAgentConfig();
  
  // Check if AgentEx is configured
  if (!apiKey || !accountId) {
    console.warn('[ClipFast] AgentEx not configured, using local fallback');
    return { success: false, error: 'AgentEx not configured', _via: 'not_configured' };
  }
  
  const url = `${baseUrl}/agents/forward/name/${agentName}${endpoint}`;
  
  try {
    console.log(`[ClipFast] Calling agent: ${agentName}${endpoint}`);
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'x-account-id': accountId,
      },
      body: JSON.stringify(payload),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[ClipFast] Agent error: ${response.status} - ${errorText}`);
      return { 
        success: false, 
        error: `Agent error: ${response.status}`,
        _via: 'agent_error'
      };
    }
    
    const data = await response.json();
    return { success: true, data, _via: 'deployed_agent' };
    
  } catch (error) {
    console.error(`[ClipFast] Network error:`, error);
    return { 
      success: false, 
      error: `Network error: ${error}`,
      _via: 'network_error'
    };
  }
}

// ============================================================================
// SEARCH AGENT FUNCTIONS
// ============================================================================

export interface Clip {
  clip_id: string;
  episode: string;
  quote: string;
  speaker: string;
  timestamp: string;
  duration_seconds: number;
  thumbnail: string;
  description: string;
  series: string;
  rights?: {
    owner: string;
    license_status: string;
    is_available: boolean;
    restrictions: string[];
  };
}

export interface SearchResult {
  success: boolean;
  clips: Clip[];
  search_method: string;
  query_interpretation: string;
  session_id: string;
}

export async function searchClips(
  query: string,
  sessionId: string,
  intendedUse?: string
): Promise<{ success: boolean; data?: SearchResult; error?: string; _via?: string }> {
  return callAgent<SearchResult>(
    AGENTS.SEARCH,
    '/search_with_rights',
    {
      query,
      session_id: sessionId,
      intended_use: intendedUse,
    }
  );
}

export interface RightsInfo {
  success: boolean;
  clip_id: string;
  owner: string;
  license_status: string;
  license_type: string;
  available_for: string[];
  restrictions: string[];
  territory: string;
  expiry: string | null;
  is_available: boolean;
  availability_message: string;
  license_id: string;
}

export async function verifyRights(
  clipId: string,
  sessionId: string,
  intendedUse?: string
): Promise<{ success: boolean; data?: RightsInfo; error?: string; _via?: string }> {
  return callAgent<RightsInfo>(
    AGENTS.SEARCH,
    '/verify_rights',
    {
      clip_id: clipId,
      session_id: sessionId,
      intended_use: intendedUse,
    }
  );
}

// ============================================================================
// LICENSE AGENT FUNCTIONS
// ============================================================================

export interface PriceResult {
  success: boolean;
  clip_id: string;
  usage_type: string;
  price: number;
  currency: string;
  breakdown: {
    base_rate: number;
    duration_charge: number;
    clip_duration_seconds: number;
    per_second_rate: number;
    subtotal: number;
    license_duration: string;
    duration_multiplier: number;
    total_price: number;
  };
  justification: string;
  valid_for: string;
  session_id: string;
}

export async function calculatePrice(
  clipId: string,
  durationSeconds: number,
  usageType: string,
  licenseDuration: string,
  sessionId: string
): Promise<{ success: boolean; data?: PriceResult; error?: string; _via?: string }> {
  return callAgent<PriceResult>(
    AGENTS.LICENSE,
    '/calculate_price',
    {
      clip_id: clipId,
      duration_seconds: durationSeconds,
      usage_type: usageType,
      license_duration: licenseDuration,
      session_id: sessionId,
    }
  );
}

export interface ContractResult {
  success: boolean;
  contract_id: string;
  contract_text: string;
  clip_id: string;
  licensee_name: string;
  usage_type: string;
  price: number;
  currency: string;
  license_type: string;
  start_date: string;
  end_date: string;
  session_id: string;
}

export async function generateContract(
  clipId: string,
  clipDetails: Record<string, unknown>,
  licenseeName: string,
  usageType: string,
  price: number,
  licenseDuration: string,
  sessionId: string
): Promise<{ success: boolean; data?: ContractResult; error?: string; _via?: string }> {
  return callAgent<ContractResult>(
    AGENTS.LICENSE,
    '/generate_contract',
    {
      clip_id: clipId,
      clip_details: clipDetails,
      licensee_name: licenseeName,
      usage_type: usageType,
      price,
      license_duration: licenseDuration,
      session_id: sessionId,
    }
  );
}

export interface LicenseResult {
  success: boolean;
  license_id: string;
  message: string;
  license_details: {
    license_id: string;
    contract_id: string;
    clip_id: string;
    licensee_name: string;
    usage_type: string;
    price: number;
    currency: string;
    issued_at: string;
    status: string;
  };
  download_url: string;
  session_id: string;
}

export async function issueLicense(
  contractId: string,
  clipId: string,
  licenseeName: string,
  usageType: string,
  price: number,
  sessionId: string
): Promise<{ success: boolean; data?: LicenseResult; error?: string; _via?: string }> {
  return callAgent<LicenseResult>(
    AGENTS.LICENSE,
    '/issue_license',
    {
      contract_id: contractId,
      clip_id: clipId,
      licensee_name: licenseeName,
      usage_type: usageType,
      price,
      payment_confirmed: true, // Mocked
      session_id: sessionId,
    }
  );
}

// ============================================================================
// TRACING FUNCTIONS
// ============================================================================

export async function traceContractChange(
  sessionId: string,
  contractId: string,
  changeType: string,
  changeDetails: string,
  reasoning: string
): Promise<{ success: boolean; error?: string }> {
  const result = await callAgent(
    AGENTS.LICENSE,
    '/trace/contract_change',
    {
      session_id: sessionId,
      contract_id: contractId,
      change_type: changeType,
      change_details: changeDetails,
      reasoning,
    }
  );
  
  return { success: result.success, error: result.error };
}

export async function traceFeedback(
  sessionId: string,
  feedbackType: string,
  details: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const result = await callAgent(
    AGENTS.SEARCH,
    '/trace/feedback',
    {
      session_id: sessionId,
      feedback_type: feedbackType,
      details,
    }
  );
  
  return { success: result.success, error: result.error };
}


