import { NextRequest, NextResponse } from "next/server"

/**
 * ClipFast Trace API Route
 * 
 * Sends traces to deployed SGP agents for observability.
 * 
 * Trace Types:
 * - search_query: Initial search prompt entered by user (Search Agent)
 * - video_selection: Which video user selected (Search Agent)
 * - pricing_calculation: Pricing details (License Agent)
 * - license_details: License generation details (License Agent)
 * - contract_edit: Contract modifications (License Agent)
 */

export const maxDuration = 60
export const dynamic = "force-dynamic"

// Get environment variables
function getApiKey(): string | undefined {
  return process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
}

function getAccountId(): string | undefined {
  return process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID
}

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
         'https://agentex.agentex.azure.workspace.egp.scale.com'
}

interface TraceRequest {
  session_id: string
  trace_type: 'search_query' | 'video_selection' | 'pricing_calculation' | 'license_details' | 'contract_edit'
  details: Record<string, unknown>
}

export async function POST(request: NextRequest) {
  try {
    const body: TraceRequest = await request.json()
    const { session_id, trace_type, details } = body

    if (!session_id || !trace_type) {
      return NextResponse.json(
        { success: false, error: "session_id and trace_type are required" },
        { status: 400 }
      )
    }

    console.log(`[ClipFast Trace] ========================================`)
    console.log(`[ClipFast Trace] Type: ${trace_type}`)
    console.log(`[ClipFast Trace] Session: ${session_id}`)
    console.log(`[ClipFast Trace] Details:`, JSON.stringify(details).substring(0, 200))

    const apiKey = getApiKey()
    const accountId = getAccountId()
    const baseUrl = getBaseUrl()

    if (!apiKey || !accountId) {
      console.log(`[ClipFast Trace] AgentEx not configured, skipping trace`)
      return NextResponse.json({
        success: false,
        error: "AgentEx configuration is missing",
        _via: "skipped",
      })
    }

    // Determine which agent to call based on trace type
    let agentName: string
    let endpoint: string
    let payload: Record<string, unknown>

    switch (trace_type) {
      case 'search_query':
        agentName = 'clipfast-search'
        endpoint = '/trace/feedback'
        payload = {
          session_id,
          feedback_type: 'search_query',
          details: {
            query: details.query,
            timestamp: new Date().toISOString(),
            ...details
          }
        }
        break
      
      case 'video_selection':
        agentName = 'clipfast-search'
        endpoint = '/trace/feedback'
        payload = {
          session_id,
          feedback_type: 'video_selection',
          details: {
            selected_clip_id: details.clip_id,
            clip_title: details.clip_title,
            clip_source: details.clip_source,
            timestamp: new Date().toISOString(),
            ...details
          }
        }
        break
      
      case 'pricing_calculation':
        agentName = 'clipfast-license'
        endpoint = '/trace/contract_change'
        payload = {
          session_id,
          change_type: 'pricing_calculated',
          details: {
            clip_id: details.clip_id,
            usage_type: details.usage_type,
            price: details.price,
            breakdown: details.breakdown,
            timestamp: new Date().toISOString(),
            ...details
          }
        }
        break
      
      case 'license_details':
        agentName = 'clipfast-license'
        endpoint = '/trace/contract_change'
        payload = {
          session_id,
          change_type: 'license_generated',
          details: {
            contract_id: details.contract_id,
            license_id: details.license_id,
            clip_id: details.clip_id,
            licensee_name: details.licensee_name,
            price: details.price,
            timestamp: new Date().toISOString(),
            ...details
          }
        }
        break
      
      case 'contract_edit':
        agentName = 'clipfast-license'
        endpoint = '/trace/contract_change'
        payload = {
          session_id,
          change_type: 'contract_edited',
          details: {
            contract_id: details.contract_id,
            edit_instruction: details.edit_instruction,
            requires_approval: details.requires_approval,
            timestamp: new Date().toISOString(),
            ...details
          }
        }
        break
      
      default:
        return NextResponse.json({
          success: false,
          error: `Unknown trace type: ${trace_type}`,
        }, { status: 400 })
    }

    // Call the deployed agent
    const agentUrl = `${baseUrl}/agents/forward/name/${agentName}${endpoint}`
    
    console.log(`[ClipFast Trace] Calling: ${agentUrl}`)

    const response = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'x-account-id': accountId,
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[ClipFast Trace] Agent error: ${response.status} - ${errorText}`)
      return NextResponse.json({
        success: false,
        error: `Agent error: ${response.status}`,
        _via: "agent_error",
      })
    }

    const result = await response.json()
    console.log(`[ClipFast Trace] Success: trace_id=${result.trace_id || session_id}`)
    console.log(`[ClipFast Trace] ========================================`)

    return NextResponse.json({
      success: true,
      trace_id: result.trace_id || session_id,
      _via: "deployed_agent",
    })

  } catch (error: unknown) {
    console.error("[ClipFast Trace] Unexpected error:", error)
    return NextResponse.json({
      success: false,
      error: `Trace failed: ${error instanceof Error ? error.message : "Unknown"}`,
    }, { status: 500 })
  }
}


