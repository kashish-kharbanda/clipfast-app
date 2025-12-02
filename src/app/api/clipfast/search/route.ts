import { NextRequest, NextResponse } from "next/server"

export const maxDuration = 60

const AGENTEX_BASE_URL = process.env.NEXT_PUBLIC_AGENTEX_API_BASE_URL || 
                         'https://agentex.agentex.azure.workspace.egp.scale.com'
const API_KEY = process.env.AGENTEX_SDK_API_KEY || process.env.SGP_API_KEY
const ACCOUNT_ID = process.env.NEXT_PUBLIC_ACCOUNT_ID || process.env.SGP_ACCOUNT_ID
const SERPAPI_KEY = process.env.SERPAPI_API_KEY

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { query, session_id, intended_use, use_youtube = true } = body

    if (!query) {
      return NextResponse.json({ success: false, error: "Query is required" }, { status: 400 })
    }

    console.log("[ClipFast] Search request:", { query, use_youtube, hasSerpApiKey: !!SERPAPI_KEY })

    // If SerpAPI key is available, try YouTube search directly from frontend
    if (use_youtube && SERPAPI_KEY) {
      console.log("[ClipFast] Searching YouTube via SerpAPI...")
      try {
        const youtubeResults = await searchYouTube(query)
        console.log("[ClipFast] YouTube results:", youtubeResults.length)
        if (youtubeResults.length > 0) {
          return NextResponse.json({
            success: true,
            clips: youtubeResults,
            search_method: "youtube_serpapi",
            query_interpretation: `YouTube search for: ${query}`,
            source: "YouTube via SerpAPI",
            session_id
          })
        }
      } catch (serpError) {
        console.error("[ClipFast] SerpAPI error:", serpError)
      }
    } else {
      console.log("[ClipFast] SerpAPI not available, using fallback")
    }

    // Check if agent is configured
    if (API_KEY && ACCOUNT_ID) {
      // Call the deployed Search agent
      const agentUrl = `${AGENTEX_BASE_URL}/agents/forward/name/clipfast-search/search_with_rights`
      
      try {
        const response = await fetch(agentUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': API_KEY,
            'x-account-id': ACCOUNT_ID,
          },
          body: JSON.stringify({ query, session_id, intended_use, use_youtube }),
        })

        if (response.ok) {
          const data = await response.json()
          return NextResponse.json(data)
        }
        console.error(`[ClipFast] Agent error: ${response.status}`)
      } catch (agentError) {
        console.error("[ClipFast] Agent call failed:", agentError)
      }
    }

    // Fallback to mock data
    console.log("[ClipFast] Using mock data fallback")
    return NextResponse.json({
      success: true,
      clips: getMockClips(query),
      search_method: "mock",
      query_interpretation: `Mock search for: ${query}`,
      source: "Mock Knowledge Base",
      session_id
    })

  } catch (error) {
    console.error("[ClipFast] Search error:", error)
    return NextResponse.json({
      success: false,
      error: "Search failed",
      clips: []
    }, { status: 500 })
  }
}

async function searchYouTube(query: string): Promise<YouTubeClip[]> {
  if (!SERPAPI_KEY) return []
  
  try {
    const params = new URLSearchParams({
      engine: "youtube",
      search_query: query,
      api_key: SERPAPI_KEY,
    })
    
    const response = await fetch(`https://serpapi.com/search?${params.toString()}`)
    
    if (!response.ok) {
      console.error(`[ClipFast] SerpAPI error: ${response.status}`)
      return []
    }
    
    const data = await response.json()
    const videoResults = data.video_results || []
    
    // Transform to our clip format
    return videoResults.slice(0, 5).map((video: SerpAPIVideoResult, i: number) => {
      const videoId = video.link?.includes("v=") 
        ? video.link.split("v=")[1]?.split("&")[0] 
        : `CLIP-${i + 1}`
      
      return {
        clip_id: `YT-${videoId}`,
        episode: video.title || "Unknown",
        quote: video.title || "",
        speaker: video.channel?.name || "Unknown Channel",
        timestamp: "0:00",
        duration_seconds: parseDuration(video.length || "0:00"),
        thumbnail: video.thumbnail?.static || video.thumbnail?.rich || "",
        description: video.description || "",
        series: video.channel?.name || "YouTube",
        youtube_link: video.link || "",
        views: video.views || 0,
        published_date: video.published_date || "",
        rights: {
          owner: video.channel?.name || "Unknown",
          license_status: "YouTube Standard License",
          is_available: true,
          restrictions: ["YouTube Terms of Service apply"]
        }
      }
    })
  } catch (error) {
    console.error("[ClipFast] YouTube search failed:", error)
    return []
  }
}

function parseDuration(durationStr: string): number {
  try {
    const parts = durationStr.split(":")
    if (parts.length === 2) {
      return parseInt(parts[0]) * 60 + parseInt(parts[1])
    } else if (parts.length === 3) {
      return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2])
    }
    return 0
  } catch {
    return 0
  }
}

interface SerpAPIVideoResult {
  title?: string
  link?: string
  channel?: { name?: string }
  length?: string
  thumbnail?: { static?: string; rich?: string }
  description?: string
  views?: number
  published_date?: string
}

interface YouTubeClip {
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
  rights: {
    owner: string
    license_status: string
    is_available: boolean
    restrictions: string[]
  }
}

function getMockClips(query: string) {
  const allClips = [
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

  const queryLower = query.toLowerCase()
  return allClips.filter(c => 
    c.quote.toLowerCase().includes(queryLower) ||
    c.speaker.toLowerCase().includes(queryLower) ||
    c.series.toLowerCase().includes(queryLower) ||
    queryLower.includes("kirk") ||
    queryLower.includes("beam") ||
    queryLower.includes("star trek")
  )
}
