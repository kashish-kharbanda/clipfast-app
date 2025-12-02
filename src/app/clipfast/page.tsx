"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"

// ============================================================================
// TYPES
// ============================================================================

interface Clip {
  clip_id: string
  episode: string
  quote: string
  speaker: string
  timestamp: string
  duration_seconds: number
  thumbnail: string
  description: string
  series: string
  youtube_link?: string
  views?: number
  published_date?: string
  rights?: {
    owner: string
    license_status: string
    is_available: boolean
    restrictions: string[]
  }
}

interface PriceBreakdown {
  base_rate: number
  duration_charge: number
  clip_duration_seconds: number
  per_second_rate: number
  subtotal: number
  license_duration: string
  duration_multiplier: number
  total_price: number
}

interface Contract {
  contract_id: string
  contract_text: string
  clip_id: string
  licensee_name: string
  usage_type: string
  price: number
  start_date: string
  end_date: string
}

interface License {
  license_id: string
  message: string
  license_details: {
    license_id: string
    contract_id: string
    clip_id: string
    licensee_name: string
    usage_type: string
    price: number
    issued_at: string
    status: string
  }
}

type Stage = "search" | "rights" | "pricing" | "contract" | "complete"

// ============================================================================
// USAGE TYPES
// ============================================================================

const USAGE_TYPES = [
  { value: "Regional Commercial", label: "Regional Commercial", description: "Commercial use within a specific region" },
  { value: "National Commercial", label: "National Commercial", description: "Commercial use nationwide" },
  { value: "Global Commercial", label: "Global Commercial", description: "Commercial use worldwide" },
  { value: "Educational", label: "Educational", description: "Use in educational materials" },
  { value: "Internal Training", label: "Internal Training", description: "Internal corporate training only" },
  { value: "Personal", label: "Personal", description: "Personal, non-commercial use" },
]

const LICENSE_DURATIONS = [
  { value: "1_year", label: "1 Year" },
  { value: "2_years", label: "2 Years" },
  { value: "5_years", label: "5 Years" },
  { value: "perpetual", label: "Perpetual" },
]

// ============================================================================
// MOCK DATA (for demo without backend)
// ============================================================================

const MOCK_CLIPS: Clip[] = [
  {
    clip_id: "ST-TOS-E01-001",
    episode: "The Man Trap (S1E01)",
    quote: "Beam me up!",
    speaker: "Captain Kirk",
    timestamp: "1:23",
    duration_seconds: 15,
    thumbnail: "/thumbnails/st-tos-e01-001.jpg",
    description: "Captain Kirk requests transport back to the Enterprise",
    series: "Star Trek: The Original Series",
    rights: {
      owner: "Paramount Global",
      license_status: "Fully Licensed",
      is_available: true,
      restrictions: []
    }
  },
  {
    clip_id: "ST-TOS-E05-002",
    episode: "The Enemy Within (S1E05)",
    quote: "Beam us up, Scotty!",
    speaker: "Captain Kirk",
    timestamp: "32:45",
    duration_seconds: 12,
    thumbnail: "/thumbnails/st-tos-e05-002.jpg",
    description: "Kirk and crew request emergency transport",
    series: "Star Trek: The Original Series",
    rights: {
      owner: "Paramount Global",
      license_status: "Fully Licensed",
      is_available: true,
      restrictions: []
    }
  }
]

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ClipFastPage() {
  // Session tracking
  const [sessionId] = useState(() => `session_${Date.now()}`)
  
  // Stage management
  const [stage, setStage] = useState<Stage>("search")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Step 1: Search
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<Clip[]>([])
  const [searchSource, setSearchSource] = useState<string>("")
  const [selectedClip, setSelectedClip] = useState<Clip | null>(null)
  
  // Step 2: Rights
  const [rightsVerified, setRightsVerified] = useState(false)
  const [rightsInfo, setRightsInfo] = useState<string>("")
  
  // Step 3: Pricing
  const [usageType, setUsageType] = useState("Regional Commercial")
  const [licenseDuration, setLicenseDuration] = useState("1_year")
  const [price, setPrice] = useState<number | null>(null)
  const [priceBreakdown, setPriceBreakdown] = useState<PriceBreakdown | null>(null)
  const [priceJustification, setPriceJustification] = useState("")
  
  // Step 4: Contract
  const [licenseeName, setLicenseeName] = useState("")
  const [contract, setContract] = useState<Contract | null>(null)
  
  // Step 5: License
  const [license, setLicense] = useState<License | null>(null)
  
  // Contract Edit Chat
  const [editInput, setEditInput] = useState("")
  const [editHistory, setEditHistory] = useState<Array<{role: "user" | "assistant", content: string, isParamountRequest?: boolean}>>([])
  const [isEditing, setIsEditing] = useState(false)
  const [pendingParamountRequest, setPendingParamountRequest] = useState<string | null>(null)
  
  // ============================================================================
  // TRACING HELPER
  // ============================================================================
  
  const sendTrace = async (
    traceType: 'search_query' | 'video_selection' | 'pricing_calculation' | 'license_details' | 'contract_edit',
    details: Record<string, unknown>
  ) => {
    try {
      await fetch("/api/clipfast/trace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          trace_type: traceType,
          details
        })
      })
    } catch (err) {
      // Silently fail - tracing should not block user flow
      console.log("[ClipFast] Trace failed:", err)
    }
  }
  
  // ============================================================================
  // API CALLS (with mock fallback)
  // ============================================================================
  
  const handleSearch = async () => {
    if (!searchQuery.trim()) return
    
    setLoading(true)
    setError(null)
    
    // Trace the search query
    sendTrace('search_query', { query: searchQuery })
    
    try {
      const response = await fetch("/api/clipfast/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, session_id: sessionId })
      })
      
      const data = await response.json()
      
      if (data.success && data.clips?.length > 0) {
        setSearchResults(data.clips)
        setSearchSource(data.source || data.search_method || "")
      } else {
        // Use mock data as fallback
        const filtered = MOCK_CLIPS.filter(c => 
          c.quote.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.speaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.series.toLowerCase().includes(searchQuery.toLowerCase())
        )
        setSearchResults(filtered.length > 0 ? filtered : MOCK_CLIPS)
      }
    } catch {
      // Use mock data on error
      setSearchResults(MOCK_CLIPS)
    } finally {
      setLoading(false)
    }
  }
  
  const handleSelectClip = async (clip: Clip) => {
    setSelectedClip(clip)
    setStage("rights")
    setLoading(true)
    
    // Trace video selection
    sendTrace('video_selection', {
      clip_id: clip.clip_id,
      clip_title: clip.quote || clip.episode,
      clip_source: clip.series || searchSource,
      duration_seconds: clip.duration_seconds
    })
    
    try {
      const response = await fetch("/api/clipfast/verify-rights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clip_id: clip.clip_id, session_id: sessionId })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setRightsVerified(data.is_available)
        setRightsInfo(`Rights Confirmed: This clip is '${data.license_status}' by ${data.owner} for third-party use via ${data.license_type}. License ID: ${data.license_id}.`)
      } else {
        // Mock fallback
        setRightsVerified(true)
        setRightsInfo(`Rights Confirmed: This clip is 'Fully Licensed by Paramount Global' for third-party use via standard agreement. License ID: ${clip.clip_id}.`)
      }
    } catch {
      // Mock fallback
      setRightsVerified(true)
      setRightsInfo(`Rights Confirmed: This clip is 'Fully Licensed by Paramount Global' for third-party use via standard agreement. License ID: ${clip.clip_id}.`)
    } finally {
      setLoading(false)
    }
  }
  
  const handleCalculatePrice = async () => {
    if (!selectedClip) return
    
    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch("/api/clipfast/calculate-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clip_id: selectedClip.clip_id,
          duration_seconds: selectedClip.duration_seconds,
          usage_type: usageType,
          license_duration: licenseDuration,
          session_id: sessionId
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setPrice(data.price)
        setPriceBreakdown(data.breakdown)
        setPriceJustification(data.justification)
        
        // Trace pricing calculation
        sendTrace('pricing_calculation', {
          clip_id: selectedClip.clip_id,
          usage_type: usageType,
          license_duration: licenseDuration,
          price: data.price,
          breakdown: data.breakdown
        })
      } else {
        // Mock fallback
        const mockPrice = usageType === "Regional Commercial" ? 99.99 : 
                         usageType === "Educational" ? 29.99 : 149.99
        setPrice(mockPrice)
        setPriceJustification(`Based on your ${selectedClip.duration_seconds}-second clip duration and '${usageType}' usage, the standard fee is $${mockPrice.toFixed(2)} (flat rate for self-service tier).`)
      }
    } catch {
      // Mock fallback
      setPrice(99.99)
      setPriceJustification(`Based on your ${selectedClip.duration_seconds}-second clip duration and '${usageType}' usage, the standard fee is $99.99 (flat rate for self-service tier).`)
    } finally {
      setLoading(false)
    }
  }
  
  const handleGenerateContract = async () => {
    if (!selectedClip || !price || !licenseeName.trim()) return
    
    setLoading(true)
    setError(null)
    setStage("contract")
    
    try {
      const response = await fetch("/api/clipfast/generate-contract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clip_id: selectedClip.clip_id,
          clip_details: {
            description: selectedClip.description,
            duration_seconds: selectedClip.duration_seconds
          },
          licensee_name: licenseeName,
          usage_type: usageType,
          price: price,
          license_duration: licenseDuration,
          session_id: sessionId
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setContract({
          contract_id: data.contract_id,
          contract_text: data.contract_text,
          clip_id: data.clip_id,
          licensee_name: data.licensee_name,
          usage_type: data.usage_type,
          price: data.price,
          start_date: data.start_date,
          end_date: data.end_date
        })
      } else {
        // Mock fallback
        setContract({
          contract_id: `CLIPFAST-2025-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
          contract_text: generateMockContract(selectedClip, licenseeName, usageType, price),
          clip_id: selectedClip.clip_id,
          licensee_name: licenseeName,
          usage_type: usageType,
          price: price,
          start_date: new Date().toISOString(),
          end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
        })
      }
    } catch {
      // Mock fallback
      setContract({
        contract_id: `CLIPFAST-2025-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
        contract_text: generateMockContract(selectedClip, licenseeName, usageType, price),
        clip_id: selectedClip.clip_id,
        licensee_name: licenseeName,
        usage_type: usageType,
        price: price,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
      })
    } finally {
      setLoading(false)
    }
  }
  
  const handleAcceptAndPay = async () => {
    if (!contract || !selectedClip) return
    
    setLoading(true)
    
    try {
      const response = await fetch("/api/clipfast/issue-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contract_id: contract.contract_id,
          clip_id: selectedClip.clip_id,
          licensee_name: licenseeName,
          usage_type: usageType,
          price: price,
          session_id: sessionId
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setLicense(data)
        setStage("complete")
        
        // Trace license issuance
        sendTrace('license_details', {
          contract_id: contract.contract_id,
          license_id: data.license_id,
          clip_id: selectedClip.clip_id,
          licensee_name: licenseeName,
          usage_type: usageType,
          price: price
        })
      } else {
        // Mock fallback
        const mockLicenseId = `CLIPFAST-2025-${Math.random().toString(36).substr(2, 4).toUpperCase()}`
        setLicense({
          license_id: mockLicenseId,
          message: `License Issued. Your License ID is ${mockLicenseId}.`,
          license_details: {
            license_id: mockLicenseId,
            contract_id: contract.contract_id,
            clip_id: selectedClip.clip_id,
            licensee_name: licenseeName,
            usage_type: usageType,
            price: price!,
            issued_at: new Date().toISOString(),
            status: "Active"
          }
        })
        setStage("complete")
      }
    } catch {
      // Mock fallback
      const mockLicenseId = `CLIPFAST-2025-${Math.random().toString(36).substr(2, 4).toUpperCase()}`
      setLicense({
        license_id: mockLicenseId,
        message: `License Issued. Your License ID is ${mockLicenseId}.`,
        license_details: {
          license_id: mockLicenseId,
          contract_id: contract.contract_id,
          clip_id: selectedClip.clip_id,
          licensee_name: licenseeName,
          usage_type: usageType,
          price: price!,
          issued_at: new Date().toISOString(),
          status: "Active"
        }
      })
      setStage("complete")
    } finally {
      setLoading(false)
    }
  }
  
  const resetFlow = () => {
    setStage("search")
    setSearchQuery("")
    setSearchResults([])
    setSearchSource("")
    setSelectedClip(null)
    setRightsVerified(false)
    setRightsInfo("")
    setUsageType("Regional Commercial")
    setLicenseDuration("1_year")
    setPrice(null)
    setPriceBreakdown(null)
    setPriceJustification("")
    setLicenseeName("")
    setContract(null)
    setLicense(null)
    setError(null)
    setEditInput("")
    setEditHistory([])
    setPendingParamountRequest(null)
  }
  
  // Handle contract edit via LLM
  const handleContractEdit = async () => {
    if (!editInput.trim() || !contract) return
    
    const userMessage = editInput.trim()
    setEditInput("")
    setEditHistory(prev => [...prev, { role: "user", content: userMessage }])
    setIsEditing(true)
    
    try {
      // Determine if this is a licensee info change or a contract terms change
      const licenseeKeywords = ["licensee", "my name", "company name", "my company", "change name", "update name", "correct name", "wrong name", "misspelled"]
      const isLicenseeChange = licenseeKeywords.some(kw => userMessage.toLowerCase().includes(kw))
      
      // Call LLM to process the edit
      const response = await fetch("/api/clipfast/edit-contract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: userMessage,
          current_contract: contract,
          session_id: sessionId
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        // Trace contract edit
        sendTrace('contract_edit', {
          contract_id: contract.contract_id,
          edit_instruction: userMessage,
          requires_approval: data.requires_paramount_approval || false,
          change_type: data.requires_paramount_approval ? 'terms_change' : 'licensee_info_change'
        })
        
        if (data.requires_paramount_approval) {
          // This is a terms/price change that needs Paramount approval
          setEditHistory(prev => [...prev, { 
            role: "assistant", 
            content: data.response,
            isParamountRequest: true
          }])
          setPendingParamountRequest(data.change_summary || userMessage)
        } else {
          // This is a licensee info change - apply immediately
          if (data.updated_contract) {
            setContract(data.updated_contract)
            setLicenseeName(data.updated_contract.licensee_name || licenseeName)
          }
          setEditHistory(prev => [...prev, { 
            role: "assistant", 
            content: data.response 
          }])
        }
      } else {
        setEditHistory(prev => [...prev, { 
          role: "assistant", 
          content: "I couldn't process that request. Please try rephrasing your change request." 
        }])
      }
    } catch (err) {
      setEditHistory(prev => [...prev, { 
        role: "assistant", 
        content: "Sorry, there was an error processing your request. Please try again." 
      }])
    } finally {
      setIsEditing(false)
    }
  }
  
  // Handle sending request to Paramount
  const handleSendToParamount = () => {
    if (!pendingParamountRequest) return
    
    setEditHistory(prev => [...prev, { 
      role: "assistant", 
      content: `Request submitted to Paramount Global for review.\n\nRequest: "${pendingParamountRequest}"\n\nExpected response time: 5-7 business days\n\nYou will receive an email notification once the review is complete. You may proceed with the current terms or wait for approval.`
    }])
    setPendingParamountRequest(null)
  }
  
  // ============================================================================
  // RENDER
  // ============================================================================
  
  return (
    <div style={{ 
      minHeight: "100vh", 
      background: "linear-gradient(180deg, #151618 0%, #1C1D1F 100%)",
      padding: "40px 20px"
    }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ 
            fontSize: 32, 
            fontWeight: 700,
            background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 50%, #d8a7ff 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            marginBottom: 8
          }}>
            ClipFast
          </div>
          <div style={{ color: "#9ca3af", fontSize: 14 }}>
            AI-Powered Media Licensing
          </div>
        </div>
        
        {/* Progress Steps */}
        <div style={{ 
          display: "flex", 
          justifyContent: "center", 
          gap: 8, 
          marginBottom: 40 
        }}>
          {["Search", "Rights", "Pricing", "Contract", "Transaction"].map((step, i) => {
            const stages: Stage[] = ["search", "rights", "pricing", "contract", "complete"]
            const isActive = stages.indexOf(stage) >= i
            const isCurrent = stages[i] === stage
            return (
              <div key={step} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: isActive ? "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)" : "#2B3039",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 600,
                  color: isActive ? "white" : "#9ca3af",
                  border: isCurrent ? "2px solid #714DFF" : "none"
                }}>
                  {i + 1}
                </div>
                <span style={{ 
                  fontSize: 13, 
                  color: isActive ? "#e5e7eb" : "#6b7280",
                  fontWeight: isCurrent ? 600 : 400
                }}>
                  {step}
                </span>
                {i < 4 && (
                  <div style={{ 
                    width: 30, 
                    height: 2, 
                    background: isActive ? "#714DFF" : "#2B3039",
                    marginLeft: 8
                  }} />
                )}
              </div>
            )
          })}
        </div>
        
        {/* Error Display */}
        {error && (
          <div style={{
            background: "#7A1331",
            border: "1px solid #dc2626",
            borderRadius: 8,
            padding: 16,
            marginBottom: 20,
            color: "#FFCED5"
          }}>
            {error}
          </div>
        )}
        
        {/* Main Content */}
        <AnimatePresence mode="wait">
          {/* STEP 1: SEARCH */}
          {stage === "search" && (
            <motion.div
              key="search"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                background: "#1C1D1F",
                borderRadius: 16,
                padding: 32,
                border: "1px solid #2B3039"
              }}
            >
              <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
                Step 1: Search for Clips
              </h2>
              <p style={{ color: "#9ca3af", marginBottom: 24 }}>
                Describe the clip you&apos;re looking for in natural language.
              </p>
              
              <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder='e.g., "Captain Kirk says Beam me up in Star Trek"'
                  style={{
                    flex: 1,
                    padding: "14px 16px",
                    background: "#2B3039",
                    border: "1px solid #3B2F75",
                    borderRadius: 10,
                    color: "white",
                    fontSize: 15
                  }}
                />
                <button
                  onClick={handleSearch}
                  disabled={loading || !searchQuery.trim()}
                  style={{
                    padding: "14px 28px",
                    background: loading ? "#2B3039" : "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
                    border: "none",
                    borderRadius: 10,
                    color: "white",
                    fontWeight: 600,
                    cursor: loading ? "not-allowed" : "pointer"
                  }}
                >
                  {loading ? "Searching..." : "Search"}
                </button>
              </div>
              
              {/* Demo button */}
              <button
                onClick={() => {
                  setSearchQuery("Captain Kirk says Beam me up in Star Trek")
                }}
                style={{
                  background: "transparent",
                  border: "1px dashed #3B2F75",
                  borderRadius: 8,
                  padding: "8px 16px",
                  color: "#a78bfa",
                  fontSize: 13,
                  cursor: "pointer",
                  marginBottom: 24
                }}
              >
                ✨ Try demo query
              </button>
              
              {/* Search Results */}
              {searchResults.length > 0 && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 600 }}>
                      Found {searchResults.length} clip(s)
                    </h3>
                    {searchSource && (
                      <span style={{ 
                        fontSize: 11, 
                        color: searchSource.includes("YouTube") ? "#ff0000" : "#a78bfa",
                        background: searchSource.includes("YouTube") ? "rgba(255,0,0,0.1)" : "rgba(167,139,250,0.1)",
                        padding: "4px 10px",
                        borderRadius: 12,
                        fontWeight: 500
                      }}>
                        {searchSource.includes("YouTube") ? "▶ YouTube" : searchSource}
                      </span>
                    )}
                  </div>
                  <div style={{ display: "grid", gap: 16 }}>
                    {searchResults.map((clip) => (
                      <div
                        key={clip.clip_id}
                        onClick={() => handleSelectClip(clip)}
                        style={{
                          background: "#2B3039",
                          borderRadius: 12,
                          padding: 20,
                          cursor: "pointer",
                          border: "1px solid #3B2F75",
                          transition: "border-color 0.2s"
                        }}
                      >
                        <div style={{ display: "flex", gap: 16 }}>
                          {/* Thumbnail - use actual image if available */}
                          {clip.thumbnail && clip.thumbnail.startsWith("http") ? (
                            <img
                              src={clip.thumbnail}
                              alt={clip.quote}
                              style={{
                                width: 160,
                                height: 90,
                                borderRadius: 8,
                                objectFit: "cover",
                                background: "#1C1D1F"
                              }}
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none'
                              }}
                            />
                          ) : (
                            <div style={{
                              width: 160,
                              height: 90,
                              background: "linear-gradient(135deg, #3B2F75 0%, #1C1D1F 100%)",
                              borderRadius: 8,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 24
                            }}>
                              🎬
                            </div>
                          )}
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 15 }}>
                              {clip.quote || clip.episode}
                            </div>
                            <div style={{ color: "#a78bfa", fontSize: 13, marginBottom: 6 }}>
                              {clip.speaker} {clip.youtube_link ? "• YouTube" : `• ${clip.series}`}
                            </div>
                            <div style={{ fontSize: 12, color: "#9ca3af" }}>
                              {clip.youtube_link ? (
                                <>
                                  {clip.views ? `${formatViews(clip.views)} views` : ""} 
                                  {clip.published_date ? ` • ${clip.published_date}` : ""}
                                </>
                              ) : (
                                <>{clip.episode} • {clip.timestamp}</>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                              Duration: {formatDuration(clip.duration_seconds)}
                            </div>
                            {clip.description && (
                              <div style={{ 
                                fontSize: 11, 
                                color: "#6b7280", 
                                marginTop: 6,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical"
                              }}>
                                {clip.description}
                              </div>
                            )}
                          </div>
                          <div style={{
                            background: clip.rights?.is_available ? "#1e5a47" : "#7A1331",
                            color: clip.rights?.is_available ? "#6ee7b7" : "#FFCED5",
                            padding: "4px 12px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 500,
                            height: "fit-content"
                          }}>
                            {clip.rights?.is_available ? "Available" : "Restricted"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
          
          {/* STEP 2: RIGHTS VERIFICATION */}
          {stage === "rights" && selectedClip && (
            <motion.div
              key="rights"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                background: "#1C1D1F",
                borderRadius: 16,
                padding: 32,
                border: "1px solid #2B3039"
              }}
            >
              <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
                Step 2: Rights Verification
              </h2>
              <p style={{ color: "#9ca3af", marginBottom: 24 }}>
                Automated ownership and licensing check.
              </p>
              
              {/* Selected Clip Summary */}
              <div style={{
                background: "#2B3039",
                borderRadius: 12,
                padding: 20,
                marginBottom: 24
              }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Selected Clip</div>
                <div style={{ color: "#a78bfa" }}>
                  &quot;{selectedClip.quote}&quot; — {selectedClip.speaker}
                </div>
                <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 4 }}>
                  {selectedClip.series} • {selectedClip.timestamp}
                </div>
              </div>
              
              {/* Rights Status */}
              {loading ? (
                <div style={{ textAlign: "center", padding: 40 }}>
                  <div style={{ fontSize: 24, marginBottom: 16 }}>⏳</div>
                  <div style={{ color: "#9ca3af" }}>Verifying rights...</div>
                </div>
              ) : (
                <div style={{
                  background: rightsVerified ? "#1e5a47" : "#7A1331",
                  borderRadius: 12,
                  padding: 20,
                  marginBottom: 24
                }}>
                  <div style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 12,
                    marginBottom: 8
                  }}>
                    <span style={{ fontSize: 24 }}>
                      {rightsVerified ? "✓" : "✗"}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: 16 }}>
                      {rightsVerified ? "Rights Verified" : "Rights Issue"}
                    </span>
                  </div>
                  <div style={{ 
                    color: rightsVerified ? "#a7f3d0" : "#FFCED5",
                    fontSize: 14,
                    lineHeight: 1.6
                  }}>
                    {rightsInfo}
                  </div>
                </div>
              )}
              
              {/* Actions */}
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => setStage("search")}
                  style={{
                    padding: "12px 24px",
                    background: "#2B3039",
                    border: "none",
                    borderRadius: 10,
                    color: "white",
                    cursor: "pointer"
                  }}
                >
                  ← Back
                </button>
                {rightsVerified && (
                  <button
                    onClick={() => setStage("pricing")}
                    style={{
                      padding: "12px 24px",
                      background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
                      border: "none",
                      borderRadius: 10,
                      color: "white",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    Continue to Pricing →
                  </button>
                )}
              </div>
            </motion.div>
          )}
          
          {/* STEP 3: PRICING */}
          {stage === "pricing" && selectedClip && (
            <motion.div
              key="pricing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                background: "#1C1D1F",
                borderRadius: 16,
                padding: 32,
                border: "1px solid #2B3039"
              }}
            >
              <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
                Step 3: Usage & Pricing
              </h2>
              <p style={{ color: "#9ca3af", marginBottom: 24 }}>
                Select your intended usage to calculate the license fee.
              </p>
              
              {/* Usage Type Selection */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ 
                  display: "block", 
                  marginBottom: 8, 
                  fontWeight: 500 
                }}>
                  What is the usage type?
                </label>
                <select
                  value={usageType}
                  onChange={(e) => setUsageType(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    background: "#2B3039",
                    border: "1px solid #3B2F75",
                    borderRadius: 10,
                    color: "white",
                    fontSize: 15
                  }}
                >
                  {USAGE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label} — {type.description}
                    </option>
                  ))}
                </select>
              </div>
              
              {/* License Duration */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ 
                  display: "block", 
                  marginBottom: 8, 
                  fontWeight: 500 
                }}>
                  License Duration
                </label>
                <select
                  value={licenseDuration}
                  onChange={(e) => setLicenseDuration(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    background: "#2B3039",
                    border: "1px solid #3B2F75",
                    borderRadius: 10,
                    color: "white",
                    fontSize: 15
                  }}
                >
                  {LICENSE_DURATIONS.map((dur) => (
                    <option key={dur.value} value={dur.value}>
                      {dur.label}
                    </option>
                  ))}
                </select>
              </div>
              
              {/* Licensee Name */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ 
                  display: "block", 
                  marginBottom: 8, 
                  fontWeight: 500 
                }}>
                  Your Name / Company
                </label>
                <input
                  type="text"
                  value={licenseeName}
                  onChange={(e) => setLicenseeName(e.target.value)}
                  placeholder="Enter licensee name"
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    background: "#2B3039",
                    border: "1px solid #3B2F75",
                    borderRadius: 10,
                    color: "white",
                    fontSize: 15
                  }}
                />
              </div>
              
              {/* Calculate Price Button */}
              <button
                onClick={handleCalculatePrice}
                disabled={loading}
                style={{
                  padding: "14px 28px",
                  background: loading ? "#2B3039" : "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
                  border: "none",
                  borderRadius: 10,
                  color: "white",
                  fontWeight: 600,
                  cursor: loading ? "not-allowed" : "pointer",
                  marginBottom: 24
                }}
              >
                {loading ? "Calculating..." : "Calculate Price"}
              </button>
              
              {/* Price Display */}
              {price !== null && (
                <div style={{
                  background: "#2B3039",
                  borderRadius: 12,
                  padding: 24,
                  marginBottom: 24
                }}>
                  <div style={{ 
                    fontSize: 32, 
                    fontWeight: 700,
                    color: "#a78bfa",
                    marginBottom: 8
                  }}>
                    ${price.toFixed(2)}
                  </div>
                  <div style={{ color: "#9ca3af", fontSize: 14, marginBottom: 16 }}>
                    {priceJustification}
                  </div>
                  {priceBreakdown && (
                  <div style={{ 
                    fontSize: 13, 
                    color: "#6b7280",
                    borderTop: "1px solid #3B2F75",
                    paddingTop: 16
                  }}>
                      <div>Base rate: ${priceBreakdown.base_rate.toFixed(2)}</div>
                      <div>Duration charge: ${priceBreakdown.duration_charge.toFixed(2)}</div>
                      <div>License period: {priceBreakdown.license_duration}</div>
                    </div>
                  )}
                </div>
              )}
              
              {/* Actions */}
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => setStage("rights")}
                  style={{
                    padding: "12px 24px",
                    background: "#2B3039",
                    border: "none",
                    borderRadius: 10,
                    color: "white",
                    cursor: "pointer"
                  }}
                >
                  ← Back
                </button>
                {price !== null && licenseeName.trim() && (
                  <button
                    onClick={handleGenerateContract}
                    disabled={loading}
                    style={{
                      padding: "12px 24px",
                      background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
                      border: "none",
                      borderRadius: 10,
                      color: "white",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    Generate Contract →
                  </button>
                )}
              </div>
            </motion.div>
          )}
          
          {/* STEP 4: CONTRACT */}
          {stage === "contract" && contract && (
            <motion.div
              key="contract"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                background: "#1C1D1F",
                borderRadius: 16,
                padding: 32,
                border: "1px solid #2B3039"
              }}
            >
              <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
                Step 4: Review Contract
              </h2>
              <p style={{ color: "#9ca3af", marginBottom: 24 }}>
                Draft Agreement Ready. Review and accept to complete licensing.
              </p>
              
              {/* Contract Summary */}
              <div style={{
                background: "#2B3039",
                borderRadius: 12,
                padding: 20,
                marginBottom: 24
              }}>
                <div style={{ 
                  display: "flex", 
                  justifyContent: "space-between",
                  marginBottom: 16
                }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Contract ID</div>
                    <div style={{ color: "#a78bfa" }}>{contract.contract_id}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 600 }}>Total</div>
                    <div style={{ color: "#2EA87A", fontSize: 20 }}>
                      ${contract.price.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div style={{ 
                  fontSize: 13, 
                  color: "#9ca3af",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8
                }}>
                  <div>Clip: {contract.clip_id}</div>
                  <div>Licensee: {contract.licensee_name}</div>
                  <div>Usage: {contract.usage_type}</div>
                  <div>Type: Non-Exclusive</div>
                </div>
              </div>
              
              {/* Contract Preview Header */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12
              }}>
                <span style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: "#9ca3af",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em"
                }}>
                  Preview
                </span>
                <button
                  onClick={() => downloadContractAsPDF(contract)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    color: "#9ca3af",
                    fontSize: 12,
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    transition: "color 0.2s"
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.color = "#714DFF")}
                  onMouseOut={(e) => (e.currentTarget.style.color = "#9ca3af")}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  <span>Download PDF</span>
                </button>
              </div>
              
              {/* Contract Text */}
              <div style={{
                background: "#0a0a0a",
                borderRadius: 12,
                padding: 24,
                marginBottom: 24,
                maxHeight: 300,
                overflow: "auto",
                fontFamily: "monospace",
                fontSize: 12,
                lineHeight: 1.8,
                color: "#d1d5db",
                whiteSpace: "pre-wrap"
              }}>
                {contract.contract_text}
              </div>
              
              {/* Contract Edit Chat Section - Enhanced UI */}
              <div style={{
                background: "#1C1D1F",
                borderRadius: 8,
                marginBottom: 24,
                border: "1px solid rgba(255,255,255,0.08)",
                overflow: "hidden"
              }}>
                {/* Header */}
                <div style={{ 
                  padding: "14px 18px",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between"
                }}>
                  <span style={{ 
                    fontWeight: 500, 
                    fontSize: 13,
                    color: "#e5e7eb",
                    letterSpacing: "-0.01em"
                  }}>
                    Request Changes
                  </span>
                  <div style={{
                    display: "flex",
                    gap: 12,
                    fontSize: 11,
                    color: "#6b7280"
                  }}>
                    <span style={{ color: "#2EA87A" }}>Instant: Licensee info</span>
                    <span style={{ color: "#9ca3af" }}>|</span>
                    <span>Approval required: Terms, pricing, regional inquiries</span>
                  </div>
                </div>
                
                {/* Chat Messages */}
                <div style={{
                  maxHeight: editHistory.length > 0 ? 220 : 0,
                  overflowY: "auto",
                  transition: "max-height 0.3s ease"
                }}>
                  {editHistory.map((msg, i) => (
                    <div key={i} style={{
                      padding: "14px 18px",
                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                      background: msg.role === "user" ? "rgba(113, 77, 255, 0.06)" : "transparent"
                    }}>
                      <div style={{ 
                        fontSize: 10, 
                        color: msg.role === "user" ? "#714DFF" : "#6b7280", 
                        marginBottom: 6,
                        fontWeight: 500,
                        textTransform: "uppercase",
                        letterSpacing: "0.05em"
                      }}>
                        {msg.role === "user" ? "You" : "System"}
                      </div>
                      <div style={{ 
                        fontSize: 13, 
                        lineHeight: 1.6,
                        color: "#d1d5db",
                        whiteSpace: "pre-wrap"
                      }}>
                        {msg.content}
                      </div>
                      
                      {/* Paramount Request Button */}
                      {msg.isParamountRequest && pendingParamountRequest && (
                        <button
                          onClick={handleSendToParamount}
                          style={{
                            marginTop: 14,
                            padding: "10px 16px",
                            background: "#2B3039",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: 6,
                            color: "#e5e7eb",
                            fontWeight: 500,
                            fontSize: 12,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            transition: "all 0.2s"
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.background = "#3B2F75"
                            e.currentTarget.style.borderColor = "#714DFF"
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.background = "#2B3039"
                            e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"
                          }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 2L11 13"/>
                            <path d="M22 2L15 22L11 13L2 9L22 2Z"/>
                          </svg>
                          Submit Request to Paramount
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                
                {/* Input Area */}
                <div style={{ 
                  padding: "14px 18px",
                  display: "flex", 
                  gap: 10,
                  borderTop: editHistory.length > 0 ? "1px solid rgba(255,255,255,0.06)" : "none"
                }}>
                  <input
                    type="text"
                    value={editInput}
                    onChange={(e) => setEditInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !isEditing && handleContractEdit()}
                    placeholder="Describe the change you'd like to make..."
                    disabled={isEditing}
                    style={{
                      flex: 1,
                      padding: "10px 14px",
                      background: "#2B3039",
                      border: "1px solid rgba(255,255,255,0.08)",
                      borderRadius: 6,
                      color: "#e5e7eb",
                      fontSize: 13,
                      outline: "none",
                      transition: "border-color 0.2s"
                    }}
                    onFocus={(e) => e.currentTarget.style.borderColor = "#714DFF"}
                    onBlur={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"}
                  />
                  <button
                    onClick={handleContractEdit}
                    disabled={isEditing || !editInput.trim()}
                    style={{
                      padding: "10px 18px",
                      background: isEditing || !editInput.trim() ? "#2B3039" : "#714DFF",
                      border: "none",
                      borderRadius: 6,
                      color: isEditing || !editInput.trim() ? "#6b7280" : "white",
                      fontWeight: 500,
                      cursor: isEditing || !editInput.trim() ? "not-allowed" : "pointer",
                      fontSize: 13,
                      transition: "all 0.2s",
                      display: "flex",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    {isEditing ? (
                      <span>Processing</span>
                    ) : (
                      <>
                        <span>Send</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12"/>
                          <polyline points="12 5 19 12 12 19"/>
                        </svg>
                      </>
                    )}
                  </button>
                </div>
              </div>
              
              {/* Actions */}
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => setStage("pricing")}
                  style={{
                    padding: "12px 24px",
                    background: "#2B3039",
                    border: "none",
                    borderRadius: 10,
                    color: "white",
                    cursor: "pointer"
                  }}
                >
                  ← Back
                </button>
                <button
                  onClick={handleAcceptAndPay}
                  disabled={loading}
                  style={{
                    padding: "14px 32px",
                    background: loading ? "#2B3039" : "linear-gradient(135deg, #2EA87A 0%, #1e7a5a 100%)",
                    border: "none",
                    borderRadius: 10,
                    color: "white",
                    fontWeight: 600,
                    cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 16
                  }}
                >
                  {loading ? "Processing..." : "Accept & Pay →"}
                </button>
              </div>
            </motion.div>
          )}
          
          {/* STEP 5: COMPLETE */}
          {stage === "complete" && license && (
            <motion.div
              key="complete"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{
                background: "#1C1D1F",
                borderRadius: 16,
                padding: 32,
                border: "1px solid #2B3039",
                textAlign: "center"
              }}
            >
              <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
              <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>
                License Issued!
              </h2>
              <p style={{ color: "#9ca3af", marginBottom: 32 }}>
                {license.message}
              </p>
              
              {/* License Card */}
              <div style={{
                background: "linear-gradient(135deg, #1e5a47 0%, #0d3d2e 100%)",
                borderRadius: 16,
                padding: 32,
                marginBottom: 32,
                textAlign: "left"
              }}>
                <div style={{ 
                  fontSize: 12, 
                  color: "#6ee7b7",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  marginBottom: 8
                }}>
                  License ID
                </div>
                <div style={{ 
                  fontSize: 24, 
                  fontWeight: 700,
                  color: "white",
                  marginBottom: 24
                }}>
                  {license.license_id}
                </div>
                
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "1fr 1fr",
                  gap: 16,
                  fontSize: 14
                }}>
                  <div>
                    <div style={{ color: "#6ee7b7", marginBottom: 4 }}>Clip</div>
                    <div style={{ color: "white" }}>{license.license_details.clip_id}</div>
                  </div>
                  <div>
                    <div style={{ color: "#6ee7b7", marginBottom: 4 }}>Licensee</div>
                    <div style={{ color: "white" }}>{license.license_details.licensee_name}</div>
                  </div>
                  <div>
                    <div style={{ color: "#6ee7b7", marginBottom: 4 }}>Usage</div>
                    <div style={{ color: "white" }}>{license.license_details.usage_type}</div>
                  </div>
                  <div>
                    <div style={{ color: "#6ee7b7", marginBottom: 4 }}>Status</div>
                    <div style={{ color: "white" }}>{license.license_details.status}</div>
                  </div>
                </div>
              </div>
              
              {/* Trace Info */}
              <div style={{
                background: "#2B3039",
                borderRadius: 12,
                padding: 16,
                marginBottom: 24,
                fontSize: 13,
                color: "#9ca3af"
              }}>
                <div style={{ fontWeight: 500, marginBottom: 8 }}>SGP Trace Details</div>
                <div>Session ID: {sessionId}</div>
                <div>All steps traced for audit compliance</div>
              </div>
              
              <button
                onClick={resetFlow}
                style={{
                  padding: "14px 32px",
                  background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
                  border: "none",
                  borderRadius: 10,
                  color: "white",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                License Another Clip
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function downloadContractAsPDF(contract: { contract_id: string; contract_text: string; clip_id: string; licensee_name: string; usage_type: string; price: number; start_date: string; end_date: string }) {
  // Create a styled HTML document for the PDF
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>License Agreement - ${contract.contract_id}</title>
      <style>
        body {
          font-family: 'Times New Roman', Times, serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 40px;
          line-height: 1.6;
          color: #333;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #333;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .header h1 {
          margin: 0;
          font-size: 24px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }
        .header .contract-id {
          color: #666;
          font-size: 14px;
          margin-top: 10px;
        }
        .meta-info {
          display: flex;
          justify-content: space-between;
          background: #f5f5f5;
          padding: 15px;
          border-radius: 4px;
          margin-bottom: 30px;
        }
        .meta-item {
          text-align: center;
        }
        .meta-label {
          font-size: 12px;
          color: #666;
          text-transform: uppercase;
        }
        .meta-value {
          font-size: 14px;
          font-weight: bold;
          margin-top: 5px;
        }
        .contract-body {
          white-space: pre-wrap;
          font-size: 12px;
          background: #fafafa;
          padding: 20px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #ddd;
          text-align: center;
          font-size: 11px;
          color: #999;
        }
        .signature-section {
          margin-top: 60px;
          display: flex;
          justify-content: space-between;
        }
        .signature-box {
          width: 45%;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 60px;
          padding-top: 10px;
        }
        @media print {
          body { padding: 20px; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Media License Agreement</h1>
        <div class="contract-id">Contract ID: ${contract.contract_id}</div>
      </div>
      
      <div class="meta-info">
        <div class="meta-item">
          <div class="meta-label">Clip ID</div>
          <div class="meta-value">${contract.clip_id}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Licensee</div>
          <div class="meta-value">${contract.licensee_name}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Usage Type</div>
          <div class="meta-value">${contract.usage_type}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">License Fee</div>
          <div class="meta-value">$${contract.price.toFixed(2)} USD</div>
        </div>
      </div>
      
      <div class="contract-body">${contract.contract_text}</div>
      
      <div class="signature-section">
        <div class="signature-box">
          <div class="signature-line">
            <strong>Licensor</strong><br/>
            Paramount Global<br/>
            Date: _______________
          </div>
        </div>
        <div class="signature-box">
          <div class="signature-line">
            <strong>Licensee</strong><br/>
            ${contract.licensee_name}<br/>
            Date: _______________
          </div>
        </div>
      </div>
      
      <div class="footer">
        Generated by ClipFast Media Licensing Platform<br/>
        ${new Date().toLocaleDateString()} | ${contract.contract_id}
      </div>
    </body>
    </html>
  `

  // Create a new window and trigger print (which allows Save as PDF)
  const printWindow = window.open('', '_blank')
  if (printWindow) {
    printWindow.document.write(htmlContent)
    printWindow.document.close()
    
    // Wait for content to load, then trigger print
    printWindow.onload = () => {
      printWindow.print()
    }
    // Fallback for browsers where onload doesn't fire
    setTimeout(() => {
      printWindow.print()
    }, 500)
  } else {
    // Fallback: download as HTML file
    const blob = new Blob([htmlContent], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `License_${contract.contract_id}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
}

function formatViews(views: number): string {
  if (views >= 1000000) {
    return `${(views / 1000000).toFixed(1)}M`
  } else if (views >= 1000) {
    return `${(views / 1000).toFixed(1)}K`
  }
  return views.toString()
}

function formatDuration(seconds: number): string {
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function generateMockContract(
  clip: Clip,
  licenseeName: string,
  usageType: string,
  price: number
): string {
  return `
MEDIA LICENSE AGREEMENT
Contract ID: CLIPFAST-2025-XXXX
Date: ${new Date().toLocaleDateString()}

PARTIES:
Licensor: Paramount Global ("Licensor")
Licensee: ${licenseeName} ("Licensee")

LICENSED CONTENT:
Clip ID: ${clip.clip_id}
Description: ${clip.description}
Duration: ${clip.duration_seconds} seconds

LICENSE TERMS:
Type: Non-Exclusive License
Usage: ${usageType}
Territory: As specified by usage type
Duration: 1 Year

CONSIDERATION:
License Fee: $${price.toFixed(2)} USD (One-time payment)

TERMS AND CONDITIONS:

1. Grant of License: Licensor grants Licensee a non-exclusive license to use the Licensed Content for the specified purpose.

2. Restrictions: Licensee shall not sublicense, transfer, or modify the Licensed Content without prior written consent.

3. Attribution: Licensee shall provide appropriate attribution as specified by Licensor.

4. Termination: This license terminates automatically upon expiration or breach of terms.

5. Liability: Licensor's liability is limited to the license fee paid.

ACCEPTANCE:
By clicking "Accept & Pay", Licensee agrees to these terms and conditions.
`.trim()
}

