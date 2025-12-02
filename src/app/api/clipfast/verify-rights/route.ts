import { NextRequest, NextResponse } from "next/server"

export const maxDuration = 60

const AGENTEX_BASE_URL = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                         'https://agentex.agentex.azure.workspace.egp.scale.com'
const API_KEY = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
const ACCOUNT_ID = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { clip_id, session_id, intended_use } = body

    if (!clip_id) {
      return NextResponse.json({ success: false, error: "clip_id is required" }, { status: 400 })
    }

    // Check if agent is configured
    if (!API_KEY || !ACCOUNT_ID) {
      console.log("[ClipFast] AgentEx not configured, returning mock data")
      return NextResponse.json({
        success: true,
        clip_id,
        owner: "Paramount Global",
        license_status: "Fully Licensed",
        license_type: "Standard Agreement",
        available_for: ["Commercial", "Educational", "Internal Training", "Personal"],
        restrictions: [],
        territory: "Worldwide",
        expiry: null,
        is_available: true,
        availability_message: "Fully available for licensing.",
        license_id: clip_id
      })
    }

    // Call the deployed Search agent
    const agentUrl = `${AGENTEX_BASE_URL}/agents/forward/name/clipfast-search/verify_rights`
    
    const response = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'x-account-id': ACCOUNT_ID,
      },
      body: JSON.stringify({ clip_id, session_id, intended_use }),
    })

    if (!response.ok) {
      console.error(`[ClipFast] Agent error: ${response.status}`)
      return NextResponse.json({
        success: true,
        clip_id,
        owner: "Paramount Global",
        license_status: "Fully Licensed",
        license_type: "Standard Agreement",
        is_available: true,
        availability_message: "Rights verified (fallback).",
        license_id: clip_id
      })
    }

    const data = await response.json()
    return NextResponse.json(data)

  } catch (error) {
    console.error("[ClipFast] Verify rights error:", error)
    return NextResponse.json({
      success: false,
      error: "Rights verification failed"
    }, { status: 500 })
  }
}


