import { useQuery } from "@tanstack/react-query";
import { getFriends, getMyChats, getCallHistory } from "../lib/api.js";
import { useGetUser } from "../hooks/useGetUser.js";
import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components/Logo.jsx";

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const handler = (e) => setMatches(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);
  return matches;
};

/* ═══════════════════════════════════════════════════════════
   PERSON AVATARS — circular with photo-like initials
   TEAM/GROUP AVATARS — square icon style
═══════════════════════════════════════════════════════════ */

const PersonAvatar = ({ initials, color, size = 28 }) => (
  <div style={{
    width: size, height: size, borderRadius: "50%",
    background: color, display: "flex", alignItems: "center",
    justifyContent: "center", fontSize: size * 0.35, fontWeight: "700",
    color: "#fff", flexShrink: 0, letterSpacing: "-0.02em",
  }}>{initials}</div>
);

const TeamAvatar = ({ icon, color, size = 28 }) => (
  <div style={{
    width: size, height: size, borderRadius: "8px",
    background: color, display: "flex", alignItems: "center",
    justifyContent: "center", fontSize: size * 0.45, flexShrink: 0,
  }}>{icon}</div>
);

/* ─── Colour palette for people ─── */
const P = {
  alex:   "#5b5bd6",
  priya:  "#0ea5e9",
  marcus: "#10b981",
  sarah:  "#f59e0b",
  dev:    "#8b5cf6",
  nina:   "#ec4899",
  raj:    "#06b6d4",
  tom:    "#6366f1",
};

/* ═══════════════════════════════════════════════════════════
   MOCKUP 1 — COLLABORATIVE WORKSPACE (whiteboard / canvas)
   Exact match: left icon sidebar (5 round coloured buttons),
   top bar with back arrow + title + Live + Save + avatar + "1 online",
   dot-grid canvas, horizontal bottom toolbar.
═══════════════════════════════════════════════════════════ */
const WorkspaceMockup = ({ onPanelClick }) => (
  <div style={{ width: "100%", background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    {/* Top bar */}
    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 14px", background: "#100e1f", borderBottom: "1px solid #1e1b33" }}>
      <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.4)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5"/></svg>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth={1.8}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      <span style={{ fontSize: "11px", fontWeight: "700", color: "rgba(255,255,255,0.8)" }}>Q3 Product Roadmap · Page 1</span>
      <div style={{ display: "flex", alignItems: "center", gap: "4px", marginLeft: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "99px", padding: "2px 8px" }}>
          <svg width="7" height="7" viewBox="0 0 24 24" fill="#10b981"><circle cx="12" cy="12" r="10"/></svg>
          <span style={{ fontSize: "8px", fontWeight: "700", color: "#10b981" }}>Live</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "2px 8px" }}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={2}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span style={{ fontSize: "8px", fontWeight: "600", color: "rgba(255,255,255,0.5)" }}>Save</span>
        </div>
        <PersonAvatar initials="A" color={P.alex} size={22}/>
        <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.3)" }}>3 online</span>
      </div>
    </div>

    <div style={{ display: "flex" }}>
      {/* Left icon sidebar — 5 round coloured buttons exactly as in screenshot */}
      <div style={{ width: "44px", background: "#0d0b1a", borderRight: "1px solid #1e1b33", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "10px", gap: "8px" }}>
        {[
          { bg: "linear-gradient(135deg,#059669,#047857)", icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" },
          { bg: "linear-gradient(135deg,#7c3aed,#6d28d9)", icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2" },
          { bg: "linear-gradient(135deg,#d97706,#b45309)", icon: "M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z" },
          { bg: "linear-gradient(135deg,#db2777,#be185d)", icon: "M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" },
          { bg: "linear-gradient(135deg,#06b6d4,#0891b2)", icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" },
        ].map((btn, i) => (
          <div key={i} onClick={() => onPanelClick?.(i)} style={{ width: "32px", height: "32px", borderRadius: "50%", background: btn.bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d={btn.icon}/></svg>
          </div>
        ))}
      </div>

      {/* Canvas area */}
      <div style={{ flex: 1, height: "290px", background: "#080614", position: "relative", overflow: "hidden" }}>
        {/* Dot grid */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)", backgroundSize: "20px 20px" }}/>

        {/* Canvas title */}
        <div style={{ position: "absolute", top: "18px", left: "50%", transform: "translateX(-50%)", fontSize: "18px", fontWeight: "900", color: "#fff", whiteSpace: "nowrap", letterSpacing: "0.02em" }}>Q3 PRODUCT ROADMAP</div>

        {/* Sticky notes */}
        <div style={{ position: "absolute", top: "14px", left: "14px", width: "105px", background: "#7c3aed", borderRadius: "5px", padding: "8px", transform: "rotate(-1.5deg)" }}>
          <p style={{ fontSize: "8px", fontWeight: "700", color: "#fff", margin: 0, lineHeight: 1.4 }}>Launch v2.0 dashboard with real-time analytics</p>
        </div>
        <div style={{ position: "absolute", top: "130px", left: "14px", width: "105px", background: "#d97706", borderRadius: "5px", padding: "8px", transform: "rotate(0.5deg)" }}>
          <p style={{ fontSize: "8px", fontWeight: "700", color: "#fff", margin: 0, lineHeight: 1.4 }}>Mobile app beta release — iOS & Android</p>
        </div>
        <div style={{ position: "absolute", top: "14px", right: "14px", width: "105px", background: "#065f46", border: "1px solid #10b981", borderRadius: "5px", padding: "8px", transform: "rotate(1deg)" }}>
          <p style={{ fontSize: "8px", fontWeight: "700", color: "#a7f3d0", margin: 0, lineHeight: 1.4 }}>API v3 — GraphQL migration complete</p>
        </div>
        <div style={{ position: "absolute", top: "130px", right: "14px", width: "105px", background: "#7f1d1d", border: "1px solid #ef4444", borderRadius: "5px", padding: "8px", transform: "rotate(-0.5deg)" }}>
          <p style={{ fontSize: "8px", fontWeight: "700", color: "#fca5a5", margin: 0, lineHeight: 1.4 }}>Security audit & penetration testing</p>
        </div>

        {/* Center code/diagram block */}
        <div style={{ position: "absolute", top: "52px", left: "50%", transform: "translateX(-50%)", background: "#1a1030", border: "1px solid rgba(124,58,237,0.35)", borderRadius: "8px", padding: "9px 12px", width: "160px" }}>
          <div style={{ fontSize: "7px", color: "#06b6d4", marginBottom: "4px", fontFamily: "monospace" }}>// Sprint Goals</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            {["✓ Auth microservice", "✓ Payment gateway", "→ Search engine", "→ Analytics"].map((t, i) => (
              <div key={i} style={{ fontSize: "7.5px", color: i < 2 ? "#10b981" : "#a78bfa", fontFamily: "monospace" }}>{t}</div>
            ))}
          </div>
        </div>

        {/* Bottom blue sticky */}
        <div style={{ position: "absolute", bottom: "36px", left: "50%", transform: "translateX(-50%)", width: "110px", background: "#1d4ed8", borderRadius: "5px", padding: "8px" }}>
          <p style={{ fontSize: "8px", fontWeight: "700", color: "#bfdbfe", margin: 0, textAlign: "center", lineHeight: 1.4 }}>Target: 95% uptime SLA by Q3 end</p>
        </div>

        {/* Arrow lines */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} viewBox="0 0 600 290">
          <line x1="119" y1="55" x2="210" y2="105" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2"/>
          <line x1="119" y1="158" x2="210" y2="148" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2"/>
          <line x1="481" y1="55" x2="370" y2="105" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2"/>
          <line x1="481" y1="158" x2="370" y2="148" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2"/>
          <line x1="300" y1="205" x2="300" y2="172" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2"/>
        </svg>

        {/* Horizontal bottom toolbar — exact match */}
        <div style={{ position: "absolute", bottom: "0", left: "0", right: "0", display: "flex", justifyContent: "center", alignItems: "center", gap: "2px", padding: "5px 8px", background: "rgba(10,8,20,0.95)", borderTop: "1px solid #1e1b33" }}>
          {[
            { d: "M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12" },           // cursor
            { d: "M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0 0 21 18V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v12a2.25 2.25 0 0 0 2.25 2.25z" }, // hand / pointer
            { d: "M16.862 4.487l1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931z" }, // pencil
            { d: "M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" }, // highlighter
            { d: "M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 1 1 3.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" }, // pen
            { d: "M20 12H4M20 12l-4 4m4-4l-4-4" },                          // eraser / arrow
            { d: "M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" },                   // arrow
            { d: "M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z" }, // T / text
            { d: "M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664" }, // sticky
            { d: "M7 16a4 4 0 0 1-.88-7.903A5 5 0 1 1 15.9 6L16 6a5 5 0 0 1 1 9.9M15 13l-3-3m0 0l-3 3m3-3v12" }, // upload
            { d: "M13.828 10.172a4 4 0 0 0-5.656 0l-4 4a4 4 0 1 0 5.656 5.656l1.102-1.101" }, // link
            { d: "M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" }, // frame / resize
            { d: "M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" }, // pages
          ].map((btn, i) => (
            <div key={i} style={{ width: "26px", height: "24px", borderRadius: "5px", background: i === 0 ? "rgba(124,58,237,0.3)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke={i === 0 ? "#a78bfa" : "rgba(255,255,255,0.35)"} strokeWidth={1.6}><path strokeLinecap="round" strokeLinejoin="round" d={btn.d}/></svg>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

/* ═══════════════════════════════════════════════════════════
   WORKSPACE PANEL MOCKUPS (5 sidebar panels)
═══════════════════════════════════════════════════════════ */

/* Panel header shared style */
const PanelHeader = ({ icon, title, color = "#7c3aed" }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "10px 14px", borderBottom: "1px solid #1e1b33" }}>
    <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
      <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke={color} strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d={icon}/></svg>
      <span style={{ fontSize: "12px", fontWeight: "800", color: "rgba(255,255,255,0.75)", letterSpacing: "0.1em", textTransform: "uppercase" }}>{title}</span>
    </div>
  </div>
);

/* 1. Team Discussion Panel */
const TeamDiscussionPanel = () => (
  <div style={{ background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <PanelHeader icon="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" title="Team Discussion" color="#10b981"/>

    {/* Broadcast bar */}
    <div style={{ padding: "8px 12px", borderBottom: "1px solid #1e1b33" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="#f59e0b" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 0 1-3.417.592l-2.147-6.15M18 13a3 3 0 1 0 0-6M5.436 13.683A4.001 4.001 0 0 1 7 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 0 1-1.564-.317z"/></svg>
          <span style={{ fontSize: "9px", fontWeight: "700", color: "rgba(255,255,255,0.6)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Broadcast</span>
        </div>
        <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5"/></svg>
      </div>
      <div style={{ background: "#13102a", borderRadius: "8px", padding: "6px 10px", marginBottom: "4px" }}>
        <span style={{ fontSize: "9.5px", color: "rgba(255,255,255,0.2)" }}>Type announcement...</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.2)" }}>0/150</span>
        <div style={{ background: "#1e1b33", borderRadius: "5px", padding: "2px 8px" }}><span style={{ fontSize: "8px", color: "rgba(255,255,255,0.4)", fontWeight: "600" }}>Send</span></div>
      </div>
    </div>

    {/* Section label */}
    <div style={{ padding: "6px 12px 4px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
        <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="#10b981" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
        <span style={{ fontSize: "9px", fontWeight: "700", color: "rgba(255,255,255,0.55)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Team Discussion</span>
      </div>
      <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"/></svg>
    </div>

    {/* Messages */}
    <div style={{ padding: "4px 12px 6px", display: "flex", flexDirection: "column", gap: "8px" }}>
      {[
        { av: "AJ", col: P.alex, name: "Alex_Johnson", time: "10:29 AM", msg: "Please check... I have completed deployement", mention: null },
        { av: "PM", col: P.priya, name: "Priya_M", time: "10:29 AM", msg: null, mention: "@Alex_Johnson", rest: " Deployment looks good!" },
        { av: "AJ", col: P.alex, name: "Alex_Johnson", time: "10:30 AM", msg: null, mention: "@Priya_M", rest: " Merging to main now" },
        { av: "MC", col: P.marcus, name: "Marcus_C", time: "10:32 AM", msg: null, mention: null, rest: "CI/CD pipeline passed ✓" },
      ].map((m, i) => (
        <div key={i} style={{ display: "flex", gap: "7px", alignItems: "flex-start" }}>
          <PersonAvatar initials={m.av} color={m.col} size={24}/>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", gap: "6px", alignItems: "baseline" }}>
              <span style={{ fontSize: "9.5px", fontWeight: "700", color: m.col }}>{m.name}</span>
              <span style={{ fontSize: "7.5px", color: "rgba(255,255,255,0.25)" }}>{m.time}</span>
            </div>
            <div style={{ background: "#13102a", borderRadius: "4px 10px 10px 10px", padding: "1px 8px", marginTop: "2px", display: "inline-block", maxWidth: "100%" }}>
              {m.mention && <span style={{ fontSize: "9px", color: "#10b981", fontWeight: "700" }}>{m.mention}</span>}
              {m.rest && <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.7)" }}>{m.rest}</span>}
              {m.msg && <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.7)" }}>{m.msg}</span>}
            </div>
          </div>
        </div>
      ))}
    </div>

    {/* Input */}
    <div style={{ padding: "8px 12px", borderTop: "1px solid #1e1b33", display: "flex", alignItems: "center", gap: "7px" }}>
      <div style={{ flex: 1, background: "#13102a", borderRadius: "8px", padding: "5px 10px" }}>
        <span style={{ fontSize: "9.5px", color: "rgba(255,255,255,0.2)" }}>Type a message... @mention</span>
      </div>
      <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"/></svg>
    </div>
  </div>
);

/* 2. Sprint Planner Panel */
const SprintPlannerPanel = () => (
  <div style={{ background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <PanelHeader icon="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2" title="Sprint Planner" color="#6366f1"/>
    <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      {[
        {
          label: "TO DO", count: 2, color: "#6366f1", dotStyle: "square",
          items: [
            { text: "Implement search microservice", who: "Alex_Johnson", time: "just now", to: null },
            { text: "Write API documentation v3", who: "Priya_M", time: "2h ago", to: "Sarah_K" },
          ],
        },
        {
          label: "IN PROGRESS", count: 1, color: "#f59e0b", dotStyle: "circle-outline",
          items: [
            { text: "Build notification system", who: "Marcus_C", time: "4h ago", to: "Alex_Johnson" },
          ],
        },
        {
          label: "COMPLETED", count: 1, color: "#10b981", dotStyle: "circle-check",
          items: [
            { text: "Setup CI/CD pipeline", who: "Sarah_K", time: "7h ago", to: null },
          ],
        },
      ].map((section, si) => (
        <div key={si} style={{ background: "#100e1f", borderRadius: "8px", border: "1px solid #1e1b33", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderBottom: "1px solid #1e1b33" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {section.dotStyle === "square" && <div style={{ width: "10px", height: "10px", borderRadius: "2px", border: `1.5px solid ${section.color}` }}/>}
              {section.dotStyle === "circle-outline" && <div style={{ width: "10px", height: "10px", borderRadius: "50%", border: `1.5px solid ${section.color}` }}/>}
              {section.dotStyle === "circle-check" && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={section.color} strokeWidth={2.5}><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>}
              <span style={{ fontSize: "9px", fontWeight: "800", color: section.color, letterSpacing: "0.08em" }}>{section.label}</span>
              <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.3)", fontWeight: "600" }}>{section.count}</span>
            </div>
            <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          </div>
          {section.items.map((item, ii) => (
            <div key={ii} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "7px 10px", borderBottom: ii < section.items.length - 1 ? "1px solid #1e1b33" : "none" }}>
              <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.2)" strokeWidth={2}><path d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm0 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm0 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "10px", fontWeight: "600", color: "rgba(255,255,255,0.8)", marginBottom: "1px" }}>{item.text}</div>
                <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.3)" }}>{item.who} · {item.time} {item.to && (
                    <span style={{ color: "#6366f1" }}> · @{item.to}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  </div>
);

/* 3. Shared Resources Panel */
const SharedResourcesPanel = () => (
  <div style={{ background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <PanelHeader icon="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z" title="Shared Resources" color="#d97706"/>
    <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      {[
        { icon: "📄", bg: "#1e1b33", name: "api-contracts-v3.csv", who: "Alex_Johnson", time: "just now", desc: "GraphQL schema definitions", ext: "CSV" },
        { icon: "🗜️", bg: "#2d1b33", name: "frontend-components.zip", who: "Priya_M", time: "47min ago", desc: "Shared UI component library", ext: "ZIP" },
        { icon: "📋", bg: "#1b2533", name: "sprint-board-export.pdf", who: "Marcus_C", time: "2h ago", desc: "Q3 sprint retrospective", ext: "PDF" },
      ].map((f, i) => (
        <div key={i} style={{ background: "#100e1f", border: "1px solid #1e1b33", borderRadius: "8px", padding: "9px 10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: f.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>{f.icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "10px", fontWeight: "700", color: "rgba(255,255,255,0.85)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
              <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.3)" }}>{f.who} · {f.time}</div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.35)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1m-4-4-4 4m0 0-4-4m4 4V4"/></svg>
              {i == 1 && (
                <>
                  <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.35)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931z"/></svg>
                  <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="#ef4444" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"/></svg>
                </>
              )}
            </div>
          </div>
          <div style={{ fontSize: "8.5px", color: "rgba(255,255,255,0.6)" }}>{f.desc}</div>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
        <div style={{ background: "#7c3aed", borderRadius: "6px", padding: "1px 8px", cursor: "pointer" }}>
          <span style={{ fontSize: "9px", fontWeight: "700", color: "#fff" }}>Choose File</span>
        </div>
        <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.25)" }}>No file chosen</span>
      </div>
    </div>
  </div>
);

/* 4. Music Lounge Panel */
const MusicLoungePanel = () => (
  <div style={{ background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <PanelHeader icon="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" title="Music Lounge" color="#db2777"/>
    <div style={{ padding: "10px 12px" }}>
      {/* Now playing */}
      <div style={{ background: "#100e1f", borderRadius: "8px", padding: "10px", marginBottom: "10px", border: "1px solid #1e1b33" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
          <div style={{ width: "38px", height: "38px", borderRadius: "6px", background: "linear-gradient(135deg,#7c3aed,#06b6d4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px" }}>🎵</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "10.5px", fontWeight: "700", color: "#fff" }}>Heat Waves</div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.35)" strokeWidth={2}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.35)" }}>Added by</span>
              <span style={{ fontSize: "8px", color: "#7c3aed", fontWeight: "700" }}>Sarah_K</span>
            </div>
          </div>
          <div style={{ background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "99px", padding: "2px 7px", display: "flex", alignItems: "center", gap: "3px" }}>
            <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#10b981" }}/>
            <span style={{ fontSize: "7.5px", color: "#10b981", fontWeight: "700" }}>Playing</span>
          </div>
        </div>
        <div style={{ height: "3px", background: "#1e1b33", borderRadius: "99px", marginBottom: "4px" }}>
          <div style={{ width: "36%", height: "100%", background: "linear-gradient(90deg,#7c3aed,#ec4899)", borderRadius: "99px" }}/>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
          <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.35)" }}>1:21</span>
          <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.35)" }}>3:48</span>
        </div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px" }}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.4)" strokeWidth={2}><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
          <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#7c3aed", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="13" height="13" fill="#fff" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          </div>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.4)" strokeWidth={2}><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.35)" strokeWidth={2}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </div>
      </div>
      {/* Queue */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.4)" strokeWidth={2}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span style={{ fontSize: "9px", fontWeight: "700", color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em" }}>QUEUE</span>
          <div style={{ background: "#7c3aed", borderRadius: "99px", width: "14px", height: "14px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: "7.5px", color: "#fff", fontWeight: "700" }}>2</span>
          </div>
        </div>
        <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      </div>
      {[
        { num: "2", title: "Perfect", who: "Marcus_C", emoji: "🎧" },
        { num: "1", title: "Despacito", who: "Alex_Johnson", emoji: "🎶" },
      ].map((q, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 0", borderBottom: i === 0 ? "1px solid #1e1b33" : "none" }}>
          <div style={{ width: "18px", textAlign: "center" }}>
            {i === 1 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "1px", alignItems: "center" }}>
                <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2.5}><path d="m18 15-6-6-6 6"/></svg>
                <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.4)", fontWeight: "700" }}>{q.num}</span>
                <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2.5}><path d="m6 9 6 6 6-6"/></svg>
              </div>
            ) : (
              <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.4)", fontWeight: "700" }}>{q.num}</span>
            )}
          </div>
          <div style={{ width: "28px", height: "28px", borderRadius: "5px", background: "#1e1b33", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>{q.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "9.5px", fontWeight: "600", color: "rgba(255,255,255,0.75)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.title}</div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#7c3aed" }}/>
              <span style={{ fontSize: "7.5px", color: "#7c3aed", fontWeight: "600" }}>Added by {q.who}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* 5. Workspace AI Assistant Panel */
const WorkspaceAIPanel = () => (
  <div style={{ background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <PanelHeader icon="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" title="Workspace Assistant" color="#06b6d4"/>
    <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      {/* User question bubble */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div style={{ background: "#7c3aed", borderRadius: "14px 14px 4px 14px", padding: "8px 12px", maxWidth: "85%" }}>
          <span style={{ fontSize: "10px", color: "#fff", fontWeight: "500" }}>Summarise today's sprint progress</span>
        </div>
      </div>
      {/* AI response */}
      <div style={{ background: "#100e1f", border: "1px solid #1e1b33", borderRadius: "14px 14px 14px 4px", padding: "10px 12px" }}>
        <p style={{ fontSize: "9.5px", color: "rgba(255,255,255,0.7)", lineHeight: 1.6, margin: 0 }}>
          Today's sprint shows strong progress. The CI/CD pipeline is <span style={{ color: "#10b981", fontWeight: "600" }}>completed</span>, search microservice and API docs are <span style={{ color: "#f59e0b", fontWeight: "600" }}>in progress</span>. The notification system task was picked up by Marcus. Team velocity is tracking above average for this sprint cycle.
        </p>
      </div>
      {/* Follow-up */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div style={{ background: "#7c3aed", borderRadius: "14px 14px 4px 14px", padding: "8px 12px", maxWidth: "85%" }}>
          <span style={{ fontSize: "10px", color: "#fff", fontWeight: "500" }}>What's blocking the notification service?</span>
        </div>
      </div>
      <div style={{ background: "#100e1f", border: "1px solid #1e1b33", borderRadius: "14px 14px 14px 4px", padding: "10px 12px" }}>
        <p style={{ fontSize: "9.5px", color: "rgba(255,255,255,0.7)", lineHeight: 1.6, margin: 0 }}>
          Based on the canvas notes, the notification service is awaiting the <span style={{ color: "#a78bfa", fontWeight: "600" }}>API v3 GraphQL schema</span> finalisation. Once Alex completes the contracts CSV, Marcus can proceed with integration.
        </p>
      </div>
    </div>
    <div style={{ padding: "8px 12px", borderTop: "1px solid #1e1b33", display: "flex", alignItems: "center", gap: "7px" }}>
      <div style={{ flex: 1, background: "#13102a", borderRadius: "8px", padding: "5px 10px" }}>
        <span style={{ fontSize: "9.5px", color: "rgba(255,255,255,0.2)" }}>Ask about your canvas...</span>
      </div>
      <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"/></svg>
    </div>
  </div>
);

/* ═══════════════════════════════════════════════════════════
   DISCUSSION MOCKUP — full sidebar + chat with file sharing
═══════════════════════════════════════════════════════════ */
const DiscussionMockup = () => (
  <div style={{ width: "100%", background: "#0d0b1a", borderRadius: "12px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
    <div style={{ display: "flex", height: "360px" }}>
      {/* Left nav icons */}
      <div style={{ width: "42px", background: "#080614", borderRight: "1px solid #1e1b33", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "10px", gap: "8px" }}>
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"/></svg>
        <div style={{ position: "relative" }}>
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="#7c3aed" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
        </div>
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z"/></svg>
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"/></svg>
      </div>

      {/* Sidebar chat list */}
      <div style={{ width: "185px", background: "#0a0818", borderRight: "1px solid #1e1b33", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "10px 10px 6px" }}>
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: "7px", padding: "5px 8px", display: "flex", alignItems: "center", gap: "5px" }}>
            <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.28)" strokeWidth={2.5}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.22)" }}>Search discussions...</span>
          </div>
        </div>
        {[
          { type: "team", icon: "🚀", name: "Project Apollo", sub: "8 members", last: "Alex_Johnson: v", time: "6:33 PM", badge: 16 },
          { type: "team", icon: "⚙️", name: "Backend Guild", sub: "5 members", last: "Priya_M: schema update", time: "Jun 16", active: true },
          { type: "team", icon: "🎨", name: "Design Sync", sub: "4 members", last: "Sarah_K: Figma link", time: "May 27" },
          { type: "person", av: "MC", col: P.marcus, name: "Marcus_C", last: "Marcus_C: reviewed PR", time: "May 26" },
          { type: "person", av: "SB", col: P.sarah, name: "Sarah_K", last: "You: Looks great!", time: "May 22" },
          { type: "person", av: "NP", col: P.nina, name: "Nina_Patel", last: "You: hello", time: "Mar 10" },
        ].map((c, i) => (
          <div key={i} style={{ padding: "7px 9px", background: c.active ? "rgba(124,58,237,0.15)" : "transparent", borderLeft: c.active ? "2px solid #7c3aed" : "2px solid transparent", display: "flex", gap: "7px", alignItems: "center", cursor: "pointer" }}>
            {c.type === "team"
              ? <TeamAvatar icon={c.icon} color={c.active ? "rgba(124,58,237,0.3)" : "rgba(255,255,255,0.06)"} size={28}/>
              : <PersonAvatar initials={c.av} color={c.col} size={28}/>
            }
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "9.5px", fontWeight: "700", color: c.active ? "#fff" : "rgba(255,255,255,0.75)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "80px" }}>{c.name}</span>
                <span style={{ fontSize: "7px", color: "rgba(255,255,255,0.28)", flexShrink: 0 }}>{c.time}</span>
              </div>
              {c.sub && <div style={{ fontSize: "7px", color: "rgba(255,255,255,0.28)" }}>{c.sub}</div>}
              <div style={{ fontSize: "7.5px", color: "rgba(255,255,255,0.25)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.last}</div>
            </div>
            {c.badge && <div style={{ minWidth: "16px", height: "16px", borderRadius: "99px", background: "#7c3aed", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}><span style={{ fontSize: "7px", color: "#fff", fontWeight: "700" }}>{c.badge}</span></div>}
            {c.active && <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"/></svg>}
          </div>
        ))}
      </div>

      {/* Chat area */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "10px 14px", borderBottom: "1px solid #1e1b33", background: "#0a0818", display: "flex", alignItems: "center", gap: "10px" }}>
          <TeamAvatar icon="⚙️" color="rgba(124,58,237,0.25)" size={28}/>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "11px", fontWeight: "700", color: "rgba(255,255,255,0.9)" }}>Backend Guild</div>
            <div style={{ fontSize: "6px", color: "#10b981", fontWeight: "700", letterSpacing: "0.07em" }}>2 ONLINE · </div>
            <div style={{ fontSize: "6px", color: "#10b981", fontWeight: "700", letterSpacing: "0.07em" }}>5 MEMBERS</div>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            {[
              "M21 21l-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z",
              "M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z",
              "m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z",
              "M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z",
              "M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM18.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z",
            ].map((d, i) => (
              <svg key={i} width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.38)" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d={d}/></svg>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, padding: "10px 14px", display: "flex", flexDirection: "column", gap: "10px", overflow: "hidden" }}>
          <div style={{ textAlign: "center" }}>
            <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.2)", background: "#100e1f", padding: "2px 10px", borderRadius: "99px" }}>JUN 3, 2026</span>
          </div>

          {/* Text message right (sent) */}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <div style={{ background: "#6d28d9", borderRadius: "12px 4px 12px 12px", padding: "7px 11px", maxWidth: "65%" }}>
              <span style={{ fontSize: "11px", color: "#fff" }}>PR #247 is ready for review — GraphQL resolvers done</span>
            </div>
          </div>

          {/* Received with emoji react */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: "7px" }}>
            <PersonAvatar initials="AJ" color={P.alex} size={22}/>
            <div>
              <div style={{ fontSize: "8.5px", color: "#5b5bd6", fontWeight: "700", marginBottom: "2px" }}>Alex.Johnson</div>
              <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: "4px 12px 12px 12px", padding: "6px 10px", display: "inline-block" }}>
                <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.8)" }}>Greak work!</span>
              </div>
              <div style={{ fontSize: "14px", marginTop: "2px" }}>😮</div>
              <div style={{ fontSize: "7.5px", color: "rgba(255,255,255,0.22)", marginTop: "1px" }}>9:55 AM</div>
            </div>
          </div>

          {/* File attachments (sent) — exactly like screenshot purple cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-end" }}>
            <div style={{ background: "#7c3aed", borderRadius: "10px", padding: "8px 12px", display: "flex", alignItems: "center", gap: "8px", minWidth: "200px" }}>
              <div style={{ width: "24px", height: "24px", borderRadius: "6px", background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9z"/></svg>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "9px", fontWeight: "700", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "160px" }}>DoublyLinkedList-Solution.cpp</div>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                  <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.7)" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1m-4-4-4 4m0 0-4-4m4 4V4"/></svg>
                  <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.7)", fontWeight: "700", letterSpacing: "0.06em" }}>DOWNLOAD</span>
                </div>
              </div>
            </div>
            <div style={{ background: "#7c3aed", borderRadius: "10px", padding: "8px 12px", display: "flex", alignItems: "center", gap: "8px", minWidth: "200px" }}>
              <div style={{ width: "24px", height: "24px", borderRadius: "6px", background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9z"/></svg>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "9px", fontWeight: "700", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "160px" }}>InfixPrefixPostfix-Notes.cpp</div>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                  <svg width="9" height="9" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.7)" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1m-4-4-4 4m0 0-4-4m4 4V4"/></svg>
                  <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.7)", fontWeight: "700", letterSpacing: "0.06em" }}>DOWNLOAD</span>
                </div>
              </div>
            </div>
            <div style={{ fontSize: "7.5px", color: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", gap: "3px" }}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth={2.5}><path d="m4.5 12.75 6 6 9-13.5"/></svg>
              10:04 AM
            </div>
          </div>
        </div>

        <div style={{ padding: "8px 12px", borderTop: "1px solid #1e1b33", background: "#0a0818", display: "flex", alignItems: "center", gap: "7px" }}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13"/></svg>
          <div style={{ flex: 1, background: "#13102a", border: "1px solid #1e1b33", borderRadius: "9px", padding: "6px 10px" }}>
            <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.18)" }}>Message discussion...</span>
          </div>
          <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#7c3aed", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"/></svg>
          </div>
        </div>
      </div>
    </div>
  </div>
);

/* ═══════════════════════════════════════════════════════════
   MEETING MOCKUP — 4 participants in grid, exact controls
═══════════════════════════════════════════════════════════ */
const MeetingMockup = () => {
  const participants = [
    { initials: "AJ", col: P.alex, name: "Alex.Johnson", muted: false, speaking: true },
    { initials: "PM", col: P.priya, name: "Priya.M", muted: true, speaking: false },
    { initials: "MC", col: P.marcus, name: "Marcus.C", muted: false, speaking: false },
    { initials: "SK", col: P.sarah, name: "Sarah.K", muted: true, speaking: false },
  ];
  return (
    <div style={{ width: "100%", maxWidth: "420px", margin: "0 auto", background: "#0d0b1a", borderRadius: "20px", border: "1px solid #1e1b33", overflow: "hidden", fontFamily: "inherit" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "11px 15px", background: "#100e1f", borderBottom: "1px solid #1e1b33" }}>
        <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z"/></svg>
        <span style={{ fontSize: "12.5px", fontWeight: "700", color: "rgba(255,255,255,0.85)" }}>Backend Guild (4)</span>
        <span style={{ marginLeft: "auto", fontSize: "12px", color: "#10b981", fontWeight: "700", fontVariantNumeric: "tabular-nums" }}>24:17</span>
      </div>

      {/* 4-person grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", padding: "12px", background: "#080614" }}>
        {participants.map((p, i) => (
          <div key={i} style={{
            background: "#0f0d20", borderRadius: "12px", padding: "18px 10px",
            display: "flex", flexDirection: "column", alignItems: "center", gap: "8px",
            border: p.speaking ? "2px solid #7c3aed" : "1px solid #1e1b33",
            boxShadow: p.speaking ? "0 0 16px rgba(124,58,237,0.15)" : "none",
          }}>
            <PersonAvatar initials={p.initials} color={p.col} size={48}/>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ fontSize: "10px", fontWeight: "600", color: "rgba(255,255,255,0.8)" }}>{p.name}</span>
              {p.muted && (
                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="#ef4444" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 19L5 5M19 5 5 19"/>
                </svg>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: "flex", justifyContent: "center", gap: "10px", padding: "14px", background: "#080614", borderTop: "1px solid #1e1b33" }}>
        {[
          { label: "Mute", d: "M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z", bg: "rgba(255,255,255,0.07)" },
          { label: "Off", d: "m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z", bg: "rgba(255,255,255,0.07)" },
          { label: "Share", d: "M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0H3", bg: "rgba(255,255,255,0.07)" },
          { label: "Hide", d: "m19.5 8.25-7.5 7.5-7.5-7.5", bg: "rgba(255,255,255,0.07)" },
          { label: "Leave", d: "M5.636 5.636a9 9 0 1 0 12.728 0M12 3v9", bg: "#ef4444" },
        ].map((btn, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
            <div style={{ width: "42px", height: "42px", borderRadius: "13px", background: btn.bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={1.7}><path strokeLinecap="round" strokeLinejoin="round" d={btn.d}/></svg>
            </div>
            <span style={{ fontSize: "8.5px", color: "rgba(255,255,255,0.38)", fontWeight: "500" }}>{btn.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   SECTION WRAPPER
═══════════════════════════════════════════════════════════ */
const Section = ({ children, style = {} }) => (
  <section style={{ padding: "72px 0", borderTop: "1px solid var(--ax-border)", ...style }}>
    {children}
  </section>
);

const SectionBadge = ({ label, color }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 12px", borderRadius: "4px", background: `${color}14`, border: `1px solid ${color}30`, marginBottom: "14px" }}>
    <span style={{ fontSize: "13px", fontWeight: "700", color, textTransform: "uppercase", letterSpacing: "0.1em" }}>{label}</span>
  </div>
);

const H2 = ({ children }) => (
  <h2 style={{ fontSize: "clamp(18px, 2vw, 22px)", fontWeight: "800", color: "var(--ax-text-primary)", lineHeight: 1.2, letterSpacing: "-0.02em", margin: "0 0 14px" }}>{children}</h2>
);

const BodyText = ({ children, isMobile }) => (
  <p style={{ fontSize: "14px", color: "var(--ax-text-secondary)", lineHeight: 1.75, margin: "0 0 28px", maxWidth: isMobile ? "100%" : "400px" }}>{children}</p>
);

const CheckRow = ({ text, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "10px" }}>
    <div style={{ width: "18px", height: "18px", borderRadius: "5px", background: `${color}14`, border: `1px solid ${color}30`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke={color} strokeWidth={2.8}><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5"/></svg>
    </div>
    <span style={{ fontSize: "12.5px", color: "var(--ax-text-secondary)", fontWeight: "500" }}>{text}</span>
  </div>
);

/* ═══════════════════════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════════════════════ */
export const HomePage = () => {
  const { authUser } = useGetUser();
  const { data: friendsData = [] } = useQuery({ queryKey: ["friends"], queryFn: getFriends });
  const friends = friendsData?.data || [];
  const { data: chatsData = [] } = useQuery({ queryKey: ["myChats"], queryFn: getMyChats });
  const chats = chatsData?.data || [];
  const { data: callHistoryData = [] } = useQuery({ queryKey: ["callHistory"], queryFn: getCallHistory });
  const callHistory = callHistoryData?.data || [];
  const firstName = authUser?.fullname?.split(" ")[0] || authUser?.username || "there";
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [activePanel, setActivePanel] = useState(0);
  const panelTimerRef = useRef(null);
  const isPausedRef = useRef(false);
  const animDirRef = useRef(1);
  const [animTrigger, setAnimTrigger] = useState(0);
  const carouselRef = useRef(null);

  const nextPanel = useCallback(() => {
    animDirRef.current = 1;
    setActivePanel(p => (p + 1) % panelFeatures.length);
    setAnimTrigger(n => n + 1);
  }, []);

  const prevPanel = useCallback(() => {
    animDirRef.current = -1;
    setActivePanel(p => (p - 1 + panelFeatures.length) % panelFeatures.length);
    setAnimTrigger(n => n + 1);
  }, []);

  const goToPanel = useCallback((i) => {
    setActivePanel(prev => {
      animDirRef.current = i > prev ? 1 : -1;
      return i;
    });
    setAnimTrigger(n => n + 1);
  }, []);

  const startInterval = () => setInterval(() => {
    if (isPausedRef.current) return;
    animDirRef.current = 1;
    setActivePanel(p => (p + 1) % panelFeatures.length);
    setAnimTrigger(n => n + 1);
  }, 5000);

  useEffect(() => {
    panelTimerRef.current = startInterval();
    return () => clearInterval(panelTimerRef.current);
  }, []);

  const resetTimer = () => {
    clearInterval(panelTimerRef.current);
    panelTimerRef.current = startInterval();
  };

  const handlePanelClick = (i) => {
    goToPanel(i);
    resetTimer();
    carouselRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const panelFeatures = [
    { label: "Team Discussion", color: "#10b981", desc: "Broadcast announcements, @mention teammates, and keep project conversations threaded — all within your workspace.", checks: ["Broadcast bar for team-wide announcements", "@mention with instant notification", "Communicate with everyone in the workspace"], Panel: TeamDiscussionPanel },
    { label: "Sprint Planner", color: "#6366f1", desc: "Manage your sprint backlog without leaving the canvas. Create tasks, assign owners, and move cards from To Do → In Progress → Completed in real time.", checks: ["To Do / In Progress / Completed columns", "Per-task assignee and timestamp", "Live updates for everyone on the board"], Panel: SprintPlannerPanel },
    { label: "Shared Resources", color: "#d97706", desc: "Upload and download project files directly from the workspace. Every asset is versioned, attributed, and immediately accessible to the team.", checks: ["Upload files with impotant notes", "Edit and delete controls for asset owner", "All contributors credited with timestamps"], Panel: SharedResourcesPanel },
    { label: "Music Lounge", color: "#db2777", desc: "Keep energy high with a shared music queue your team controls together. Anyone can add tracks, upvote, or downvote — the vibe is a team decision.", checks: ["Collaborative, vote-controlled queue", "Real-time playback state for all members", "Search and add from the lounge"], Panel: MusicLoungePanel },
    { label: "Workspace Assistant", color: "#06b6d4", desc: "Ask anything about your canvas, sprint, or team discussion — the AI assistant has full context of your workspace and answers in seconds.", checks: ["Canvas-aware Q&A and summarisation", "Sprint progress detection", "Context from discussions & resources"], Panel: WorkspaceAIPanel },
  ];

  const featureCards = [
  { 
    title: "Direct Discussions", 
    desc: "Real-time 1-on-1 conversations with read receipts, typing indicators and reaction support.", 
    d: "M8.625 12a1.125 1.125 0 1 1-2.25 0 1.125 1.125 0 0 1 2.25 0Zm4.875 0a1.125 1.125 0 1 1-2.25 0 1.125 1.125 0 0 1 2.25 0Zm4.875 0a1.125 1.125 0 1 1-2.25 0 1.125 1.125 0 0 1 2.25 0Z M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z", 
    color: "#7c3aed" 
  },
  { 
    title: "Group Discussions", 
    desc: "Create teams, manage members, assign admins, and collaborate with the team.", 
    d: "M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z", 
    color: "#6366f1" 
  },
  { 
    title: "Voice & Video Meetings", 
    desc: "HD meetings with mute, camera, and screen share — directly from any discussion.", 
    d: "M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z", 
    color: "#10b981" 
  },
  { 
    title: "Collaborative Boards", 
    desc: "Infinite whiteboard, documents, presentations with sticky notes, shapes, code blocks, and real-time co-editing.", 
    d: "M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10", 
    color: "#d97706" 
  },
  { 
    title: "Sprint Planner", 
    desc: "Built-in kanban board for managing sprint tasks inside your workspace.", 
    d: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4", 
    color: "#8b5cf6" 
  },
  { 
    title: "Shared Resources", 
    desc: "Share and download files in any discussion — with attribution and download links.", 
    d: "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z", 
    color: "#06b6d4" 
  },
  { 
    title: "Music Lounge", 
    desc: "Collaborative music queue — the whole team controls the vibe together.", 
    d: "M15 2V13.8C14.3 13.3 13.45 13 12.5 13C10.01 13 8 15.01 8 17.5S10.01 22 12.5 22S17 19.99 17 17.5V7L21 6V3.5L15 5V2Z", 
    color: "#db2777" 
  },
  { 
    title: "Workspace Assistant", 
    desc: "Ask your assisstant anything about the current canvas, sprint status, or discussion thread.", 
    d: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.455L14.25 6l1.035-.259a3.375 3.375 0 002.455-2.455L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.455L21.75 6l-1.035.259a3.375 3.375 0 00-2.455 2.455z", 
    color: "#059669" 
  },
];
  return (
    <div style={{ minHeight: "100vh", background: "var(--ax-bg)", fontFamily: "inherit", position: "relative", overflow: "hidden" }}>
      {/* Subtle noise texture overlay */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E\")", opacity: 0.4 }}/>

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1160px", margin: "0 auto", padding: isMobile ? "0 16px" : "0 24px" }}>

        {/* ── LOGO ── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "14px", padding: "24px 0 0" }}>
          <Logo size="xl" orbitInset="12px" showText={false} />
          <span style={{ fontSize: "50px", fontWeight: "700", fontFamily: "var(--ax-font-display, inherit)", letterSpacing: "-0.03em", color: "var(--ax-text-primary)" }}>
            Align<span className="ax-gradient-text">X</span>
          </span>
        </div>

        {/* ── HERO ── */}
        <section style={{ padding: isMobile ? "48px 0 40px" : "80px 0 60px" }}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? "40px" : "60px", alignItems: "center" }}>
            <div>
              <h1 style={{ fontSize: "clamp(34px,4vw,52px)", fontWeight: "900", color: "var(--ax-text-primary)", lineHeight: 1.08, letterSpacing: "-0.03em", margin: "0 0 18px" }}>
                Your team's workspace,<br/>
                <span style={{ color: "var(--ax-primary-500)" }}>always aligned.</span>
              </h1>
              <p style={{ fontSize: "16px", color: "var(--ax-text-secondary)", lineHeight: 1.75, maxWidth: "420px", margin: "0 0 36px" }}>
                Have discussions, start meetings, plan sprints, share files, and collaborate seamlessly — all in one workspace your team will actually use.
              </p>
              {!authUser && (
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <Link to="/user/register"
                    style={{
                      display: "inline-flex", alignItems: "center", gap: "8px",
                      padding: "12px 28px", borderRadius: "12px",
                      background: "var(--ax-primary-500)", color: "#fff",
                      fontSize: "15px", fontWeight: "700", textDecoration: "none",
                    }}>
                    Get Started
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"/>
                    </svg>
                  </Link>
                  <Link to="/user/login"
                    style={{
                      display: "inline-flex", alignItems: "center", justifyContent: "center",
                      padding: "12px 28px", borderRadius: "12px",
                      background: "transparent", color: "var(--ax-text-primary)",
                      fontSize: "15px", fontWeight: "700", textDecoration: "none",
                      border: "1px solid var(--ax-border)",
                    }}>
                    Sign In
                  </Link>
                </div>
              )}
            </div>
            <div style={{ position: "relative", maxWidth: isMobile ? "100%" : "none" }}>
              <WorkspaceMockup onPanelClick={handlePanelClick}/>
            </div>
          </div>
        </section>

        {/* ── WORKSPACE PANELS INTRO ── */}
        <Section style={isMobile ? { padding: "56px 0" } : {}}>
          <div style={{ textAlign: "center", marginBottom: isMobile ? "8px" : "12px" }}>
            <SectionBadge label="Workspace Panels" color="#7c3aed"/>
            <h2 style={{ fontSize: "clamp(28px,4.5vw,42px)", fontWeight: "800", color: "var(--ax-text-primary)", letterSpacing: "-0.02em", margin: "0 0 12px" }}>5 TOOLS. 1 WORKSPACE.</h2>
            <p style={{ fontSize: "14px", color: "var(--ax-text-tertiary)", maxWidth: "500px", margin: "0 auto", lineHeight: 1.7 }}>
              Every panel sits inside your workspace and is shared live with your team.
            </p>
          </div>

          <style>{`
            @keyframes slideForward { from { opacity:0; transform:translateX(36px); } to { opacity:1; transform:translateX(0); } }
            @keyframes slideBackward { from { opacity:0; transform:translateX(-36px); } to { opacity:1; transform:translateX(0); } }
            .carousel-anim { animation: slideForward 0.35s ease-out; }
            .carousel-anim-back { animation: slideBackward 0.35s ease-out; }
          `}</style>
          {/* Carousel — one panel at a time */}
          <div ref={carouselRef} style={{ position: "relative", minHeight: isMobile ? "auto" : "450px", paddingLeft: isMobile ? "40px" : "80px", paddingRight: isMobile ? "40px" : "80px", paddingTop: "80px"}}
            onMouseEnter={() => { isPausedRef.current = true; }}
            onMouseLeave={() => { isPausedRef.current = false; resetTimer(); }}
            onTouchStart={() => { isPausedRef.current = true; }}
            onTouchEnd={() => { isPausedRef.current = false; resetTimer(); }}>
            <button onClick={() => { prevPanel(); resetTimer(); }}
              style={{ position: "absolute", left: "0", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: "10px", color: "var(--ax-text-tertiary)", display: "flex", alignItems: "center", transition: "color 0.2s", zIndex: 2 }}
              onMouseEnter={e => e.currentTarget.style.color = "var(--ax-text-primary)"}
              onMouseLeave={e => e.currentTarget.style.color = "var(--ax-text-tertiary)"}
              title="Previous">
              <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5"/></svg>
            </button>
            <button onClick={() => { nextPanel(); resetTimer(); }}
              style={{ position: "absolute", right: "0", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: "10px", color: "var(--ax-text-tertiary)", display: "flex", alignItems: "center", transition: "color 0.2s", zIndex: 2 }}
              onMouseEnter={e => e.currentTarget.style.color = "var(--ax-text-primary)"}
              onMouseLeave={e => e.currentTarget.style.color = "var(--ax-text-tertiary)"}
              title="Next">
              <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5"/></svg>
            </button>
            <div key={animTrigger} className={animDirRef.current === 1 ? "carousel-anim" : "carousel-anim-back"}>
              {(() => { const ActivePanel = panelFeatures[activePanel].Panel; return (
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? "28px" : "64px", alignItems: "center" }}>
                <div>
                  <SectionBadge label={panelFeatures[activePanel].label} color={panelFeatures[activePanel].color}/>
                  <BodyText isMobile={isMobile}>{panelFeatures[activePanel].desc}</BodyText>
                  {panelFeatures[activePanel].checks.map((c, ci) => <CheckRow key={ci} text={c} color={panelFeatures[activePanel].color}/>)}
                </div>
                <div>
                  <ActivePanel/>
                </div>
              </div>
              );})()}
            </div>
            {/* Navigation dots */}
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", marginTop: isMobile ? "28px" : "36px" }}>
              {panelFeatures.map((f, i) => (
                <button key={i} onClick={() => { goToPanel(i); resetTimer(); }}
                  style={{ width: "5px", height: "5px", borderRadius: "50%", border: "none", background: i === activePanel ? f.color : `${f.color}33`, cursor: "pointer", transition: "all 0.3s ease", transform: i === activePanel ? "scale(1.4)" : "scale(1)" }}>
                </button>
              ))}
            </div>
          </div>
        </Section>

        {/* ── DISCUSSIONS & MEETINGS INTRO ── */}
        <Section style={isMobile ? { padding: "56px 0" } : {}}>
          <div style={{ textAlign: "center", marginBottom: isMobile ? "40px" : "56px" }}>
            <h1 style={{ fontSize: "clamp(28px,4.5vw,42px)", fontWeight: "800", color: "var(--ax-text-primary)", letterSpacing: "-0.02em", margin: "0 0 12px" }}>Talk, share, decide — all in one place.</h1>
            <p style={{ fontSize: "14px", color: "var(--ax-text-tertiary)", maxWidth: "480px", margin: "0 auto", lineHeight: 1.7 }}>
              Persistent discussions with file sharing as well as live updates and a full call system — connected to every workspace your team uses.
            </p>
          </div>

          {/* Discussions row */}
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? "32px" : "64px", alignItems: "center", marginBottom: isMobile ? "48px" : "72px" }}>
            <div style={{ position: "relative", order: isMobile ? 2 : 0 }}>
              <DiscussionMockup/>
            </div>
            <div style={{ order: isMobile ? 1 : 0 }}>
              <SectionBadge label="Discussions" color="#7c3aed"/>
              <H2>Every conversation - organised and searchable.</H2>
              <BodyText isMobile={isMobile}>Direct and team discussions with rich file sharing, reactions, and live updates. Every message is persisted and full-text searchable — your team's knowledge base, built automatically.</BodyText>
              {[
                "Instant file sharing and intuitive emoji reactions",
                "Real-time awareness with typing indicators and read receipts",
                "Smart semantic message search to find meaning, not just keywords",
                "Automatic, organized history across all your threads",
              ].map((c, i) => <CheckRow key={i} text={c} color="#7c3aed"/>)}
            </div>
          </div>

          {/* Meetings row */}
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? "32px" : "64px", alignItems: "center" }}>
            <div>
              <SectionBadge label="HD Meetings" color="#10b981"/>
              <H2>Face-to-face, from anywhere in your team.</H2>
              <BodyText isMobile={isMobile}>One-click HD voice and video meetings for the whole team — with a live participant grid, mute controls, screen sharing, and a persistent meeting history.</BodyText>
              {[
                "HD voice and video for every participant",
                "Mute, camera off, and screen share controls",
                "Participant grid with speaking indicator",
                "Full meeting history",
              ].map((c, i) => <CheckRow key={i} text={c} color="#10b981"/>)}
            </div>
            <div>
              <MeetingMockup/>
            </div>
          </div>
        </Section>

        {/* ── ALL FEATURES GRID ── */}
        <Section style={isMobile ? { padding: "56px 0" } : {}}>
          <div style={{ textAlign: "center", marginBottom: isMobile ? "28px" : "44px" }}>
            <SectionBadge label="Everything included" color="#7c3aed"/>
            <h2 style={{ fontSize: "clamp(28px,4.5vw,42px)", fontWeight: "800", color: "var(--ax-text-primary)", letterSpacing: "-0.02em", margin: "0 0 10px" }}>One platform. No feature gates.</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)", gap: "10px" }}>
            {featureCards.map((f, i) => (
              <div key={i}
                style={{ background: "var(--ax-surface)", border: "1px solid var(--ax-border)", borderRadius: "10px", padding: "18px", cursor: "default", transition: "border-color 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "var(--ax-border-strong)"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "var(--ax-border)"}
              >
                <div style={{ width: "34px", height: "34px", borderRadius: "8px", background: `${f.color}18`, border: `1px solid ${f.color}28`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke={f.color} strokeWidth={1.7}><path strokeLinecap="round" strokeLinejoin="round" d={f.d}/></svg>
                </div>
                <div style={{ fontSize: "15px", fontWeight: "700", color: "var(--ax-text-primary)", marginBottom: "5px" }}>{f.title}</div>
                <div style={{ fontSize: "12.5px", color: "var(--ax-text-tertiary)", lineHeight: 1.6 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </Section>

      </div>
    </div>
  );
};