import Link from "next/link";

export default function Home() {
  return (
    <div style={{ 
      minHeight: "100vh", 
      display: "flex", 
      flexDirection: "column",
      alignItems: "center", 
      justifyContent: "center",
      background: "linear-gradient(180deg, #151618 0%, #1C1D1F 100%)",
      padding: 40
    }}>
      <div style={{ textAlign: "center", maxWidth: 600 }}>
        <div style={{ 
          fontSize: 48, 
          fontWeight: 700, 
          marginBottom: 16,
          background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 50%, #d8a7ff 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent"
        }}>
          ClipFast
        </div>
        <div style={{ fontSize: 20, color: "#9ca3af", marginBottom: 40 }}>
          AI-Powered Media Licensing Platform
        </div>
        
        <div style={{ 
          background: "#1C1D1F", 
          borderRadius: 16, 
          padding: 32,
          border: "1px solid #2B3039"
        }}>
          <div style={{ fontSize: 16, color: "#d1d5db", marginBottom: 24, lineHeight: 1.6 }}>
            Search iconic clips, verify rights instantly, and generate licenses in seconds.
            Powered by AI agents for seamless media licensing.
          </div>
          
          <Link 
            href="/clipfast"
            style={{
              display: "inline-block",
              padding: "14px 32px",
              background: "linear-gradient(135deg, #714DFF 0%, #a78bfa 100%)",
              color: "white",
              borderRadius: 10,
              fontWeight: 600,
              fontSize: 16,
              textDecoration: "none",
              transition: "transform 0.2s, box-shadow 0.2s"
            }}
          >
            Start Licensing →
          </Link>
        </div>
        
        <div style={{ 
          marginTop: 40, 
          display: "grid", 
          gridTemplateColumns: "repeat(3, 1fr)", 
          gap: 20 
        }}>
          {[
            { icon: "🔍", title: "Smart Search", desc: "Find clips with natural language" },
            { icon: "✓", title: "Instant Rights", desc: "Automated ownership verification" },
            { icon: "📄", title: "Auto Contracts", desc: "AI-generated license agreements" }
          ].map((item, i) => (
            <div key={i} style={{ 
              background: "#1C1D1F", 
              borderRadius: 12, 
              padding: 20,
              border: "1px solid #2B3039"
            }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{item.icon}</div>
              <div style={{ fontWeight: 600, marginBottom: 4, color: "#e5e7eb" }}>{item.title}</div>
              <div style={{ fontSize: 13, color: "#9ca3af" }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
