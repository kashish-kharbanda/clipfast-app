import { NextRequest, NextResponse } from "next/server"

export const maxDuration = 60

const AGENTEX_BASE_URL = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                         'https://agentex.agentex.azure.workspace.egp.scale.com'
const API_KEY = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
const ACCOUNT_ID = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { contract_id, clip_id, licensee_name, usage_type, price, session_id } = body

    if (!contract_id || !clip_id) {
      return NextResponse.json({ 
        success: false, 
        error: "contract_id and clip_id are required" 
      }, { status: 400 })
    }

    // Check if agent is configured
    if (!API_KEY || !ACCOUNT_ID) {
      console.log("[ClipFast] AgentEx not configured, returning mock license")
      return NextResponse.json(generateMockLicense(contract_id, clip_id, licensee_name, usage_type, price, session_id))
    }

    // Call the deployed License agent
    const agentUrl = `${AGENTEX_BASE_URL}/agents/forward/name/clipfast-license/issue_license`
    
    const response = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'x-account-id': ACCOUNT_ID,
      },
      body: JSON.stringify({ 
        contract_id, 
        clip_id, 
        licensee_name, 
        usage_type, 
        price, 
        payment_confirmed: true,
        session_id 
      }),
    })

    if (!response.ok) {
      console.error(`[ClipFast] Agent error: ${response.status}`)
      return NextResponse.json(generateMockLicense(contract_id, clip_id, licensee_name, usage_type, price, session_id))
    }

    const data = await response.json()
    return NextResponse.json(data)

  } catch (error) {
    console.error("[ClipFast] Issue license error:", error)
    return NextResponse.json({
      success: false,
      error: "License issuance failed"
    }, { status: 500 })
  }
}

function generateMockLicense(
  contractId: string,
  clipId: string,
  licenseeName: string,
  usageType: string,
  price: number,
  sessionId: string
) {
  const licenseId = `CLIPFAST-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`
  
  return {
    success: true,
    license_id: licenseId,
    message: `License Issued. Your License ID is ${licenseId}.`,
    license_details: {
      license_id: licenseId,
      contract_id: contractId,
      clip_id: clipId,
      licensee_name: licenseeName,
      usage_type: usageType,
      price,
      currency: "USD",
      issued_at: new Date().toISOString(),
      status: "Active"
    },
    download_url: `/licenses/${licenseId}/download`,
    session_id: sessionId
  }
}


