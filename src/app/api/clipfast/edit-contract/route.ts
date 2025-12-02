import { NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"

export const maxDuration = 60

const OPENAI_API_KEY = process.env.OPENAI_API_KEY

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { instruction, current_contract, session_id } = body

    if (!instruction || !current_contract) {
      return NextResponse.json({ 
        success: false, 
        error: "instruction and current_contract are required" 
      }, { status: 400 })
    }

    // Determine if this is a licensee-only change or requires Paramount approval
    const licenseeKeywords = [
      "licensee", "my name", "company name", "my company", 
      "change name", "update name", "correct name", "wrong name", 
      "misspelled", "typo", "spelled wrong", "fix name"
    ]
    const isLicenseeChange = licenseeKeywords.some(kw => 
      instruction.toLowerCase().includes(kw)
    )

    // Keywords that indicate contract terms changes (need Paramount approval)
    const termsKeywords = [
      "price", "cost", "fee", "discount", "cheaper", "expensive",
      "territory", "region", "country", "worldwide", "global", "local",
      "duration", "extend", "longer", "perpetual", "years",
      "usage", "commercial", "educational", "rights", "exclusive",
      "terms", "conditions", "clause", "restriction", "liability",
      "attribution", "credit", "sublicense", "transfer", "modify"
    ]
    const requiresParamountApproval = termsKeywords.some(kw => 
      instruction.toLowerCase().includes(kw)
    )

    // If no OpenAI key, use simple logic
    if (!OPENAI_API_KEY) {
      if (isLicenseeChange && !requiresParamountApproval) {
        // Extract new name from instruction
        const nameMatch = instruction.match(/(?:to|as|name is|called)\s+["']?([^"']+)["']?/i)
        const newName = nameMatch ? nameMatch[1].trim() : current_contract.licensee_name
        
        const updatedContract = {
          ...current_contract,
          licensee_name: newName,
          contract_text: current_contract.contract_text.replace(
            new RegExp(current_contract.licensee_name, 'g'),
            newName
          )
        }
        
        return NextResponse.json({
          success: true,
          response: `Licensee name updated to "${newName}". The contract has been refreshed with this change.`,
          updated_contract: updatedContract,
          requires_paramount_approval: false
        })
      } else {
        return NextResponse.json({
          success: true,
          response: `This change involves contract terms that require approval from Paramount Global.\n\nYour request: "${instruction}"\n\nParamount will review this request and respond within 5-7 business days.`,
          requires_paramount_approval: true,
          change_summary: instruction
        })
      }
    }

    // Use LLM for smarter processing
    const openai = new OpenAI({ apiKey: OPENAI_API_KEY })

    const systemPrompt = `You are a contract editing assistant for ClipFast, a media licensing platform.

Analyze the user's change request and determine:
1. Is this a simple licensee information update (name, company)? These can be applied instantly.
2. Is this a contract terms change (price, territory, usage rights, duration, terms & conditions)? These require Paramount approval.

Current contract details:
- Contract ID: ${current_contract.contract_id}
- Licensee: ${current_contract.licensee_name}
- Clip ID: ${current_contract.clip_id}
- Usage Type: ${current_contract.usage_type}
- Price: $${current_contract.price}

Return JSON with:
{
  "change_type": "licensee_info" | "contract_terms",
  "can_apply_instantly": boolean,
  "response_message": "Your response to the user",
  "updated_licensee_name": "New name if changed, or null",
  "change_summary": "Brief summary of what they want to change"
}`

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: instruction }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    })

    const result = JSON.parse(response.choices[0].message.content || "{}")

    if (result.can_apply_instantly && result.updated_licensee_name) {
      // Apply licensee name change
      const updatedContract = {
        ...current_contract,
        licensee_name: result.updated_licensee_name,
        contract_text: current_contract.contract_text.replace(
          new RegExp(current_contract.licensee_name, 'g'),
          result.updated_licensee_name
        )
      }
      
      return NextResponse.json({
        success: true,
        response: result.response_message || `Licensee name updated to "${result.updated_licensee_name}". The contract has been refreshed.`,
        updated_contract: updatedContract,
        requires_paramount_approval: false
      })
    } else {
      // Requires Paramount approval
      return NextResponse.json({
        success: true,
        response: result.response_message || `This change requires approval from Paramount Global. Use the button below to submit your request for review.`,
        requires_paramount_approval: true,
        change_summary: result.change_summary || instruction
      })
    }

  } catch (error) {
    console.error("[ClipFast] Edit contract error:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to process edit request"
    }, { status: 500 })
  }
}

