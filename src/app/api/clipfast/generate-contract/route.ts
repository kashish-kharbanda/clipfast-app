import { NextRequest, NextResponse } from "next/server"

export const maxDuration = 120

const AGENTEX_BASE_URL = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                         'https://agentex.agentex.azure.workspace.egp.scale.com'
const API_KEY = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
const ACCOUNT_ID = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { clip_id, clip_details, licensee_name, usage_type, price, license_duration, session_id } = body

    if (!clip_id || !licensee_name) {
      return NextResponse.json({ 
        success: false, 
        error: "clip_id and licensee_name are required" 
      }, { status: 400 })
    }

    // Check if agent is configured
    if (!API_KEY || !ACCOUNT_ID) {
      console.log("[ClipFast] AgentEx not configured, returning mock contract")
      return NextResponse.json(generateMockContract(clip_id, clip_details, licensee_name, usage_type, price, license_duration, session_id))
    }

    // Call the deployed License agent
    const agentUrl = `${AGENTEX_BASE_URL}/agents/forward/name/clipfast-license/generate_contract`
    
    const response = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'x-account-id': ACCOUNT_ID,
      },
      body: JSON.stringify({ clip_id, clip_details, licensee_name, usage_type, price, license_duration, session_id }),
    })

    if (!response.ok) {
      console.error(`[ClipFast] Agent error: ${response.status}`)
      return NextResponse.json(generateMockContract(clip_id, clip_details, licensee_name, usage_type, price, license_duration, session_id))
    }

    const data = await response.json()
    return NextResponse.json(data)

  } catch (error) {
    console.error("[ClipFast] Generate contract error:", error)
    return NextResponse.json({
      success: false,
      error: "Contract generation failed"
    }, { status: 500 })
  }
}

function generateMockContract(
  clipId: string,
  clipDetails: { description?: string, duration_seconds?: number },
  licenseeName: string,
  usageType: string,
  price: number,
  licenseDuration: string,
  sessionId: string
) {
  const contractId = `CLIPFAST-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`
  const startDate = new Date()
  
  let endDate: Date | null = null
  let durationLabel = "1 Year"
  
  switch (licenseDuration) {
    case "1_year":
      endDate = new Date(startDate.getTime() + 365 * 24 * 60 * 60 * 1000)
      durationLabel = "1 Year"
      break
    case "2_years":
      endDate = new Date(startDate.getTime() + 730 * 24 * 60 * 60 * 1000)
      durationLabel = "2 Years"
      break
    case "5_years":
      endDate = new Date(startDate.getTime() + 1825 * 24 * 60 * 60 * 1000)
      durationLabel = "5 Years"
      break
    case "perpetual":
      endDate = null
      durationLabel = "Perpetual"
      break
  }

  const contractText = `
MEDIA LICENSE AGREEMENT
Contract ID: ${contractId}
Date: ${startDate.toLocaleDateString()}

PARTIES:
Licensor: Paramount Global ("Licensor")
Licensee: ${licenseeName} ("Licensee")

LICENSED CONTENT:
Clip ID: ${clipId}
Description: ${clipDetails?.description || 'Video clip'}
Duration: ${clipDetails?.duration_seconds || 'N/A'} seconds

LICENSE TERMS:
Type: Non-Exclusive License
Usage: ${usageType}
Territory: As specified by usage type
Duration: ${durationLabel}

CONSIDERATION:
License Fee: $${price.toFixed(2)} USD (One-time payment)

TERMS AND CONDITIONS:

1. Grant of License: Licensor grants Licensee a non-exclusive license to use the Licensed Content for the specified purpose.

2. Restrictions: Licensee shall not sublicense, transfer, or modify the Licensed Content without prior written consent.

3. Attribution: Licensee shall provide appropriate attribution as specified by Licensor.

4. Termination: This license terminates automatically upon expiration or breach of terms.

5. Liability: Licensor's liability is limited to the license fee paid.

6. Governing Law: This agreement shall be governed by the laws of the State of California.

ACCEPTANCE:
By clicking "Accept & Pay", Licensee agrees to these terms and conditions.
`.trim()

  return {
    success: true,
    contract_id: contractId,
    contract_text: contractText,
    clip_id: clipId,
    licensee_name: licenseeName,
    usage_type: usageType,
    price,
    currency: "USD",
    license_type: "Non-Exclusive",
    start_date: startDate.toISOString(),
    end_date: endDate ? endDate.toISOString() : "Perpetual",
    session_id: sessionId
  }
}


