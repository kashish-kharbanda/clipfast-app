import { NextRequest, NextResponse } from "next/server"

export const maxDuration = 60

const AGENTEX_BASE_URL = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                         'https://agentex.agentex.azure.workspace.egp.scale.com'
const API_KEY = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
const ACCOUNT_ID = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { clip_id, duration_seconds, usage_type, license_duration, session_id } = body

    if (!clip_id) {
      return NextResponse.json({ success: false, error: "clip_id is required" }, { status: 400 })
    }

    // Check if agent is configured
    if (!API_KEY || !ACCOUNT_ID) {
      console.log("[ClipFast] AgentEx not configured, returning mock price")
      const mockPrice = calculateMockPrice(usage_type, duration_seconds, license_duration)
      return NextResponse.json({
        success: true,
        clip_id,
        usage_type,
        price: mockPrice.total,
        currency: "USD",
        breakdown: mockPrice.breakdown,
        justification: `Based on your ${duration_seconds}-second clip duration and '${usage_type}' usage, the standard fee is $${mockPrice.total.toFixed(2)}.`,
        valid_for: mockPrice.breakdown.license_duration,
        session_id
      })
    }

    // Call the deployed License agent
    const agentUrl = `${AGENTEX_BASE_URL}/agents/forward/name/clipfast-license/calculate_price`
    
    const response = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'x-account-id': ACCOUNT_ID,
      },
      body: JSON.stringify({ clip_id, duration_seconds, usage_type, license_duration, session_id }),
    })

    if (!response.ok) {
      console.error(`[ClipFast] Agent error: ${response.status}`)
      const mockPrice = calculateMockPrice(usage_type, duration_seconds, license_duration)
      return NextResponse.json({
        success: true,
        clip_id,
        usage_type,
        price: mockPrice.total,
        currency: "USD",
        breakdown: mockPrice.breakdown,
        justification: `Based on your ${duration_seconds}-second clip duration and '${usage_type}' usage, the standard fee is $${mockPrice.total.toFixed(2)} (fallback).`,
        valid_for: mockPrice.breakdown.license_duration,
        session_id
      })
    }

    const data = await response.json()
    return NextResponse.json(data)

  } catch (error) {
    console.error("[ClipFast] Calculate price error:", error)
    return NextResponse.json({
      success: false,
      error: "Price calculation failed"
    }, { status: 500 })
  }
}

function calculateMockPrice(usageType: string, durationSeconds: number, licenseDuration: string) {
  const rates: Record<string, { base: number, perSecond: number }> = {
    "Regional Commercial": { base: 99.99, perSecond: 5.00 },
    "National Commercial": { base: 299.99, perSecond: 15.00 },
    "Global Commercial": { base: 999.99, perSecond: 50.00 },
    "Educational": { base: 29.99, perSecond: 1.00 },
    "Internal Training": { base: 49.99, perSecond: 2.00 },
    "Personal": { base: 9.99, perSecond: 0.50 },
  }
  
  const multipliers: Record<string, { label: string, mult: number }> = {
    "1_year": { label: "1 Year", mult: 1.0 },
    "2_years": { label: "2 Years", mult: 1.8 },
    "5_years": { label: "5 Years", mult: 3.5 },
    "perpetual": { label: "Perpetual", mult: 7.0 },
  }
  
  const rate = rates[usageType] || rates["Regional Commercial"]
  const durConfig = multipliers[licenseDuration] || multipliers["1_year"]
  
  const baseRate = rate.base
  const durationCharge = durationSeconds * rate.perSecond
  const subtotal = baseRate + durationCharge
  const total = subtotal * durConfig.mult
  
  return {
    total: Math.round(total * 100) / 100,
    breakdown: {
      base_rate: baseRate,
      duration_charge: durationCharge,
      clip_duration_seconds: durationSeconds,
      per_second_rate: rate.perSecond,
      subtotal,
      license_duration: durConfig.label,
      duration_multiplier: durConfig.mult,
      total_price: Math.round(total * 100) / 100
    }
  }
}


