import { useState, useEffect, useRef, useCallback } from "react";

// ─── BRAND TOKENS ───
const C = {
  bg: "#faf9f5", dark: "#141413", orange: "#d97757", blue: "#6a9bcc",
  green: "#788c5d", gray: "#b0aea5", lightGray: "#e8e6dc", cream: "#f5f3ee",
  text: "#141413", muted: "#6a685e", faint: "#b0aea5",
};

// ─── ENV ───
const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || "";
const CHAT_ENABLED = Boolean(ANTHROPIC_API_KEY);

// ─── PERSISTENT PROGRESS (localStorage) ───
function loadProgress() {
  try {
    const raw = localStorage.getItem("onboarding-progress");
    return raw ? JSON.parse(raw) : { foundationsDone: false, path: null, completed: [] };
  } catch {
    return { foundationsDone: false, path: null, completed: [] };
  }
}
function saveProgress(data) {
  try {
    localStorage.setItem("onboarding-progress", JSON.stringify(data));
  } catch {}
}

// ─── CLAUDE CHAT COMPONENT ───
function ClaudeChat({ prompt, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const callClaude = useCallback(async (msgs) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "You are a senior Anthropic colleague helping a new Applied AI team member think through concepts during onboarding. Be warm, direct, and Socratic. Ask follow-up questions to sharpen their thinking. Keep responses concise — 2-3 paragraphs max. Never lecture. Push them to think deeper.",
          messages: msgs,
        }),
      });
      const data = await response.json();
      const text = data.content?.filter(b => b.type === "text").map(b => b.text).join("\n") || "I wasn't able to respond — try again.";
      return text;
    } catch (err) {
      setError("Couldn't reach Claude. Check your connection and try again.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const userMsg = { role: "user", content: prompt };
      setMessages([userMsg]);
      const reply = await callClaude([userMsg]);
      if (reply) setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    };
    init();
  }, [prompt, callClaude]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim() };
    const newMsgs = [...messages, userMsg];
    setMessages(newMsgs);
    setInput("");
    const reply = await callClaude(newMsgs);
    if (reply) setMessages(prev => [...prev, { role: "assistant", content: reply }]);
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", flexDirection: "column", background: "rgba(20,20,19,0.5)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div style={{ flex: 1, maxWidth: 640, width: "100%", margin: "0 auto", display: "flex", flexDirection: "column" }} onClick={e => e.stopPropagation()}>
        <div style={{ flex: 1 }} />
        <div style={{ background: C.bg, borderRadius: "16px 16px 0 0", border: `1px solid ${C.lightGray}`, borderBottom: "none", maxHeight: "75vh", display: "flex", flexDirection: "column", boxShadow: "0 -8px 32px rgba(0,0,0,0.08)" }}>
          {/* Header */}
          <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.lightGray}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
            <div>
              <div style={{ fontFamily: "var(--sans)", fontSize: 14, fontWeight: 500, color: C.dark }}>Thinking with Claude</div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: C.faint, marginTop: 2 }}>Your onboarding colleague</div>
            </div>
            <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, color: C.faint, cursor: "pointer", padding: "4px 8px" }}>×</button>
          </div>
          {/* Messages */}
          <div style={{ flex: 1, overflow: "auto", padding: "16px 20px" }}>
            {messages.map((m, i) => (
              <div key={i} style={{ marginBottom: 16 }}>
                <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 1.5, color: m.role === "user" ? C.orange : C.blue, textTransform: "uppercase", marginBottom: 6 }}>
                  {m.role === "user" ? "You" : "Claude"}
                </div>
                <div style={{ fontFamily: "var(--sans)", fontSize: 14, lineHeight: 1.7, color: C.muted, whiteSpace: "pre-wrap" }}>{m.content}</div>
              </div>
            ))}
            {loading && (
              <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: C.faint, opacity: 0.7 }}>
                Claude is thinking<span style={{ animation: "pulse 1.5s infinite" }}>...</span>
              </div>
            )}
            {error && <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "#a32d2d", marginTop: 8 }}>{error}</div>}
            <div ref={bottomRef} />
          </div>
          {/* Input */}
          <div style={{ padding: "12px 20px 16px", borderTop: `1px solid ${C.lightGray}`, display: "flex", gap: 10, flexShrink: 0 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendMessage()}
              placeholder="Continue the conversation..."
              style={{ flex: 1, fontFamily: "var(--sans)", fontSize: 14, padding: "10px 14px", border: `1px solid ${C.lightGray}`, borderRadius: 8, background: C.bg, color: C.dark, outline: "none" }}
            />
            <button onClick={sendMessage} disabled={loading || !input.trim()} style={{ fontFamily: "var(--sans)", fontSize: 13, fontWeight: 500, color: C.bg, background: loading ? C.faint : C.orange, border: "none", borderRadius: 8, padding: "10px 18px", cursor: loading ? "wait" : "pointer", transition: "background 0.2s" }}>Send</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ARCHITECTURE DIAGRAM (inline SVG) ───
function ArchitectureDiagram() {
  return (
    <div style={{ margin: "20px 0", border: `1px solid ${C.lightGray}`, borderRadius: 12, overflow: "hidden", background: C.cream }}>
      <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.lightGray}` }}>
        <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: C.faint, textTransform: "uppercase" }}>Interactive diagram</div>
      </div>
      <div style={{ padding: 16 }}>
        <svg width="100%" viewBox="0 0 680 580" style={{ display: "block" }}>
          <defs>
            <marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M2 1L8 5L2 9" fill="none" stroke={C.gray} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </marker>
          </defs>
          {/* Layer labels */}
          <text x="340" y="16" textAnchor="middle" fill={C.faint} fontSize="11" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">USER INTERFACES</text>
          {/* Top tier: Surfaces */}
          {[
            { x: 40, label: "Claude.ai", sub: "Web, mobile, desktop" },
            { x: 252, label: "Claude Code", sub: "Agentic CLI + Agent SDK" },
            { x: 464, label: "Custom apps", sub: "API + SDKs" },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y="28" width="175" height="52" rx="8" fill={C.orange + "10"} stroke={C.orange + "40"} strokeWidth="0.5" />
              <text x={b.x + 87.5} y="48" textAnchor="middle" dominantBaseline="central" fill={C.orange} fontSize="13" fontWeight="500" fontFamily="IBM Plex Sans, sans-serif">{b.label}</text>
              <text x={b.x + 87.5} y="66" textAnchor="middle" dominantBaseline="central" fill={C.muted} fontSize="11" fontFamily="IBM Plex Sans, sans-serif">{b.sub}</text>
            </g>
          ))}
          {/* Arrows down */}
          {[127, 339, 551].map((x, i) => <line key={i} x1={x} y1="80" x2={x} y2="108" stroke={C.gray} strokeWidth="1" markerEnd="url(#a)" />)}
          {/* Platform container */}
          <rect x="25" y="112" width="630" height="310" rx="16" fill="none" stroke={C.lightGray} strokeWidth="0.5" strokeDasharray="6 4" />
          <text x="340" y="132" textAnchor="middle" fill={C.faint} fontSize="11" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">ANTHROPIC PLATFORM</text>
          {/* API bar */}
          <rect x="45" y="144" width="590" height="48" rx="8" fill={C.blue + "10"} stroke={C.blue + "40"} strokeWidth="0.5" />
          <text x="340" y="163" textAnchor="middle" dominantBaseline="central" fill={C.blue} fontSize="13" fontWeight="500" fontFamily="IBM Plex Sans, sans-serif">Messages API</text>
          <text x="340" y="180" textAnchor="middle" dominantBaseline="central" fill={C.muted} fontSize="10" fontFamily="IBM Plex Sans, sans-serif">Tool use · Streaming · Extended thinking · Structured outputs · Citations · Batch</text>
          {/* Arrows to extensions */}
          {[137, 339, 542].map((x, i) => <line key={i} x1={x} y1="192" x2={x} y2="214" stroke={C.gray} strokeWidth="1" markerEnd="url(#a)" />)}
          {/* Three pillars */}
          {[
            { x: 45, label: "MCP", lines: ["External tools + data", "Partner + custom servers", "Dynamic tool discovery"], color: C.green },
            { x: 247, label: "Skills", lines: ["Procedural knowledge", "Pre-built + custom + 3P", "Progressive disclosure"], color: C.orange },
            { x: 450, label: "Projects", lines: ["Persistent context", "Custom instructions", "Reference documents"], color: C.blue },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y="218" width="185" height="88" rx="8" fill={b.color + "08"} stroke={b.color + "30"} strokeWidth="0.5" />
              <text x={b.x + 92.5} y="238" textAnchor="middle" dominantBaseline="central" fill={b.color} fontSize="13" fontWeight="500" fontFamily="IBM Plex Sans, sans-serif">{b.label}</text>
              {b.lines.map((line, j) => (
                <text key={j} x={b.x + 92.5} y={256 + j * 16} textAnchor="middle" dominantBaseline="central" fill={C.muted} fontSize="10" fontFamily="IBM Plex Sans, sans-serif">{line}</text>
              ))}
            </g>
          ))}
          {/* Composability arrows */}
          <line x1="230" y1="262" x2="247" y2="262" stroke={C.lightGray} strokeWidth="0.8" strokeDasharray="3 3" />
          <line x1="432" y1="262" x2="450" y2="262" stroke={C.lightGray} strokeWidth="0.8" strokeDasharray="3 3" />
          {/* Bottom connections */}
          {[137, 339, 542].map((x, i) => <line key={i} x1={x} y1="306" x2={x} y2="328" stroke={C.gray} strokeWidth="1" markerEnd="url(#a)" />)}
          {[
            { x: 45, label: "External services", sub: "Notion · Slack · Figma · GitHub" },
            { x: 247, label: "Code execution", sub: "Sandboxed VM + filesystem" },
            { x: 450, label: "Your knowledge", sub: "Docs · Style guides · Data" },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y="332" width="185" height="52" rx="8" fill={C.cream} stroke={C.lightGray} strokeWidth="0.5" />
              <text x={b.x + 92.5} y="352" textAnchor="middle" dominantBaseline="central" fill={C.dark} fontSize="12" fontWeight="500" fontFamily="IBM Plex Sans, sans-serif">{b.label}</text>
              <text x={b.x + 92.5} y="370" textAnchor="middle" dominantBaseline="central" fill={C.faint} fontSize="10" fontFamily="IBM Plex Sans, sans-serif">{b.sub}</text>
            </g>
          ))}
          {/* Model tier */}
          <text x="340" y="416" textAnchor="middle" fill={C.faint} fontSize="11" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">MODEL FAMILY</text>
          {/* Arrows to models */}
          {[127, 339, 551].map((x, i) => <line key={i} x1={x} y1="398" x2={x} y2="426" stroke={C.gray} strokeWidth="1" markerEnd="url(#a)" />)}
          {[
            { x: 40, label: "Claude Opus", sub: "Max intelligence" },
            { x: 252, label: "Claude Sonnet", sub: "Speed + intelligence" },
            { x: 464, label: "Claude Haiku", sub: "Speed + efficiency" },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y="430" width="175" height="52" rx="8" fill={C.dark + "06"} stroke={C.lightGray} strokeWidth="0.5" />
              <text x={b.x + 87.5} y="450" textAnchor="middle" dominantBaseline="central" fill={C.dark} fontSize="13" fontWeight="500" fontFamily="IBM Plex Sans, sans-serif">{b.label}</text>
              <text x={b.x + 87.5} y="468" textAnchor="middle" dominantBaseline="central" fill={C.faint} fontSize="11" fontFamily="IBM Plex Sans, sans-serif">{b.sub}</text>
            </g>
          ))}
          {/* Legend */}
          <line x1="280" y1="510" x2="310" y2="510" stroke={C.lightGray} strokeWidth="0.8" strokeDasharray="3 3" />
          <text x="316" y="514" fill={C.faint} fontSize="10" fontFamily="IBM Plex Mono, monospace">= composable</text>
        </svg>
      </div>
    </div>
  );
}

// ─── PROGRESS BAR COMPONENT ───
function ProgressIndicator({ foundationsDone, foundationStep, totalFoundations, completedChapters, totalChapters }) {
  const foundationPct = foundationsDone ? 100 : Math.round((foundationStep / totalFoundations) * 100);
  const chapterPct = Math.round((completedChapters / totalChapters) * 100);
  const overallPct = foundationsDone ? Math.round((50 + (chapterPct / 2))) : Math.round(foundationPct / 2);
  return (
    <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 200, background: C.lightGray }}>
      <div style={{ height: "100%", width: `${overallPct}%`, background: `linear-gradient(90deg, ${C.orange}, ${C.blue})`, borderRadius: "0 2px 2px 0", transition: "width 0.6s ease" }} />
    </div>
  );
}

// ─── FOUNDATIONS CONTENT ───
const FOUNDATIONS = [
  {
    id: "welcome", label: "Welcome", title: "Welcome to Anthropic",
    content: [
      { type: "text", value: "You've joined a company that believes AI will be the most transformative technology in human history — and that getting it right matters more than getting there first." },
      { type: "quote", value: "AI has the potential to pose unprecedented risks to humanity if things go badly. It also has the potential to create unprecedented benefits for humanity if things go well.", attr: "Anthropic's founding premise" },
      { type: "text", value: "Anthropic was founded in 2021 by Dario and Daniela Amodei, along with a team of researchers who believed safety couldn't be an afterthought — it had to be the organizing principle. We're a Public Benefit Corporation, which means our charter legally requires us to weigh our mission alongside business outcomes." },
      { type: "heading", value: "How we work" },
      { type: "values", items: [
        { title: "High-trust, low-ego", desc: "We communicate kindly and directly, assuming good intentions even in disagreement." },
        { title: "Empirical first", desc: "We care about the size of our impact, not the sophistication of our methods." },
        { title: "Simplest solution", desc: "We don't invent a spaceship if all we need is a bicycle." },
        { title: "Safety as science", desc: "We treat AI safety as a systematic science, not a set of rules." },
      ]},
      { type: "text", value: "Every role here contributes to this mission. As a member of the Applied AI team, you're the bridge between what we build and how the world uses it. The quality of your work directly shapes whether customers trust AI to do important things." },
    ],
  },
  {
    id: "claude", label: "Meet Claude", title: "Meet Claude",
    content: [
      { type: "text", value: "Claude is our AI assistant — the product of everything Anthropic has learned about building safe, helpful, and honest AI systems. It's not a search engine, not a chatbot, and not autocomplete. It's a reasoning partner." },
      { type: "heading", value: "The model family" },
      { type: "models", items: [
        { name: "Claude Opus", color: C.orange, desc: "Maximum intelligence. Complex reasoning, nuanced analysis, research synthesis. The model you reach for when the problem is genuinely hard and the stakes are high.", tag: "Deepest reasoning" },
        { name: "Claude Sonnet", color: C.blue, desc: "The workhorse. Fast, intelligent, and versatile. Ideal for agentic coding, daily workflows, and most customer deployments. Start here when you're not sure.", tag: "Best all-around" },
        { name: "Claude Haiku", color: C.green, desc: "Speed and efficiency. Real-time applications, high-volume classification, routing layers. The model that makes multi-model architectures economical.", tag: "Fastest + cheapest" },
      ]},
      { type: "heading", value: "What makes Claude different" },
      { type: "text", value: "Claude is trained using Constitutional AI — a technique Anthropic pioneered where the model learns to evaluate its own outputs against a set of principles. This means Claude doesn't just follow rules; it reasons about whether its responses are helpful, honest, and safe." },
      { type: "text", value: "Extended thinking lets Claude show its reasoning process, making it possible for customers to audit how it reached a conclusion. This is a meaningful differentiator in regulated industries where explainability matters." },
      { type: "reflect", prompt: "Think about a customer scenario where explainable AI reasoning would be a dealbreaker requirement. What industry? What's at stake?" },
    ],
  },
  {
    id: "platform", label: "The platform", title: "The Anthropic platform",
    content: [
      { type: "text", value: "Claude doesn't live in one place. It's accessible through multiple surfaces, all built on the same foundation. Understanding this architecture is the single most important thing you'll learn in this onboarding." },
      { type: "heading", value: "How it all connects" },
      { type: "diagram" },
      { type: "text", value: "Every surface talks to the same API. A solution you architect for a customer works the same way whether they access Claude through our app, their own app via the API, or Claude Code in their development workflow." },
      { type: "heading", value: "Three extension layers" },
      { type: "text", value: "On top of the API, three capabilities extend what Claude can do. MCP connects Claude to external services through standardized tool discovery. Skills give Claude procedural expertise — packaged instructions it loads dynamically. Projects hold persistent context: custom instructions and reference documents scoped to a use case." },
      { type: "text", value: "These three compose. A customer might use an MCP server to pull data from Salesforce, a Skill to generate a branded report from that data, inside a Project pre-loaded with their style guide. Understanding this composability is what separates good solutions architects from great ones." },
      { type: "reflect", prompt: "Look at the diagram above. Pick two extension layers and describe a customer use case where you'd need both but neither alone would be sufficient." },
    ],
  },
  {
    id: "composability", label: "Composability", title: "How it all fits together",
    content: [
      { type: "text", value: "The most common mistake new team members make is thinking about Anthropic's products as a feature list. They're not. They're a composable stack. The value isn't in any single capability — it's in how they combine." },
      { type: "heading", value: "A real scenario" },
      { type: "scenario", title: "Financial services compliance review", steps: [
        { layer: "API", detail: "Messages API with extended thinking for chain-of-thought audit trails on every decision." },
        { layer: "MCP", detail: "Custom MCP server connecting to the bank's document management system and regulatory database." },
        { layer: "Skills", detail: "Custom Skill generating compliance reports in the bank's required format." },
        { layer: "Projects", detail: "Project pre-loaded with the latest regulatory guidelines and prior review templates." },
        { layer: "Model", detail: "Opus for the review itself (high-stakes reasoning). Haiku for initial document classification (high volume, simple decisions)." },
      ]},
      { type: "text", value: "Every layer adds something the others can't. Remove the MCP connection and Claude can't access the documents. Remove the Skill and the output format is wrong. Remove the Project and Claude lacks the regulatory context. Remove extended thinking and there's no audit trail." },
      { type: "heading", value: "Multi-model patterns" },
      { type: "patterns", items: [
        { name: "Router pattern", desc: "Haiku classifies complexity → simple stays on Haiku, complex escalates to Sonnet or Opus. Cuts cost 60–80%." },
        { name: "Draft-review", desc: "Sonnet generates at speed → Opus reviews and refines. Quality of Opus, throughput closer to Sonnet." },
        { name: "Extract-synthesize", desc: "Haiku extracts data from many docs in parallel → Sonnet synthesizes findings." },
        { name: "Plan-execute", desc: "Opus creates the plan and defines success criteria → Sonnet executes each step." },
      ]},
      { type: "reflect", prompt: "Pick an industry you know well. Sketch a customer problem and map it to the Anthropic stack — which surfaces, which extensions, which model pattern?" },
    ],
  },
  {
    id: "mindset", label: "Your role", title: "The Applied AI mindset",
    content: [
      { type: "text", value: "You're not selling software. You're helping organizations navigate the most significant technology shift of their careers. That's a different job." },
      { type: "heading", value: "What the best on this team do" },
      { type: "values", items: [
        { title: "Lead with the problem", desc: "Never start with the product. Start with what the customer is trying to accomplish and work backward to the architecture." },
        { title: "Be honest about gaps", desc: "Claude isn't the best tool for everything. Saying so builds more trust than any feature demo." },
        { title: "Build, don't just describe", desc: "A working demo in 30 minutes is worth more than a 30-slide deck. Show the thing." },
        { title: "Think in compositions", desc: "Individual features are table stakes. The value is in how they compose into solutions no one else can offer." },
      ]},
      { type: "heading", value: "The competitive landscape" },
      { type: "text", value: "You'll encounter OpenAI, Google, and AWS in nearly every conversation. Our position isn't that we're better at everything — it's that our architecture composes differently and our safety posture opens doors in regulated industries that others can't." },
      { type: "text", value: "In Chapter 5, you'll build a competitive battlecard and practice handling real objections. For now, internalize this: we win by being the most trustworthy, the most composable, and the most honest about what we can and can't do." },
      { type: "heading", value: "You're ready" },
      { type: "text", value: "You now have the mental model. The six chapters ahead will turn that understanding into capability — you'll build real things, handle real scenarios, and produce artifacts you'll use in the field. Let's go." },
    ],
  },
];

const CHAPTERS = [
  { id: 1, number: "01", title: "See the whole board", subtitle: "Map the full product surface through hands-on composition exercises.", skills: ["Product architecture", "Model selection", "Composability"], challenge: "Given a customer's problem, trace the solution through every layer of the Anthropic stack — then whiteboard it with your cohort.", output: "Architecture reference diagram + model selection guide", time: "90 min + 30 min pre-work", color: C.orange },
  { id: 2, number: "02", title: "Build the foundation", subtitle: "The Messages API is the substrate. Build a working app with tool use, streaming, and extended thinking.", skills: ["Messages API", "Tool use", "Structured outputs", "Streaming"], challenge: "Build a research assistant that searches, reasons with extended thinking, and returns structured answers with citations. 30 minutes. Go.", output: "Working API demo + capabilities reference card", time: "90 min + 30 min pre-work", color: C.blue },
  { id: 3, number: "03", title: "Connect to everything", subtitle: "Build an MCP server from scratch and understand the trust model.", skills: ["MCP protocol", "Server development", "Security model", "Partner ecosystem"], challenge: "Stand up a custom MCP server that exposes an internal knowledge base. Connect it to Claude. Demo tool discovery live.", output: "Custom MCP server + architecture explainer", time: "90 min + 45 min pre-work", color: C.green },
  { id: 4, number: "04", title: "Teach Claude your craft", subtitle: "Skills, Projects, and Claude Code — turning Claude into your team's specialist.", skills: ["Custom skills", "Progressive disclosure", "Projects", "Claude Code"], challenge: "Build a custom Skill that generates branded reports. Deploy it in Claude Code. Create a Project with brand guidelines. Generate a real deliverable.", output: "Custom skill + decision framework", time: "90 min + 30 min pre-work", color: C.orange },
  { id: 5, number: "05", title: "Earn the conversation", subtitle: "Honest competitive positioning and solution architectures that hold up.", skills: ["Competitive analysis", "Objection handling", "Solution architecture"], challenge: "Role-play: your customer is deep into GPT-4 and skeptical. Architect a solution, handle their objections, close with a demo plan.", output: "Competitive battlecard + scenario playbook", time: "90 min + 45 min pre-work", color: C.blue },
  { id: 6, number: "06", title: "Ship it", subtitle: "Full-stack customer solution from a blind brief. Working demo. Peer review.", skills: ["End-to-end design", "Live demo", "Peer review"], challenge: "Blind customer brief to working demo and 10-minute presentation. Your cohort scores you. Make it count.", output: "Capstone presentation + live demo", time: "120 min session", color: C.green },
];

const PATHS = [
  { id: "sa", label: "Solutions architect", desc: "Deep technical, customer-facing architecture" },
  { id: "gtm", label: "GTM enablement", desc: "Positioning, field training, competitive strategy" },
  { id: "tam", label: "Technical account mgr", desc: "Relationship-first with technical credibility" },
];

// ─── CONTENT RENDERER ───
function ContentBlock({ block, idx, onReflect }) {
  const delay = `${0.08 + idx * 0.04}s`;
  if (block.type === "text") return <p style={{ ...st.bodyText, ...st.fadeUp, animationDelay: delay }}>{block.value}</p>;
  if (block.type === "heading") return <h3 style={{ ...st.sectionHeading, ...st.fadeUp, animationDelay: delay }}>{block.value}</h3>;
  if (block.type === "diagram") return <div style={{ ...st.fadeUp, animationDelay: delay }}><ArchitectureDiagram /></div>;

  if (block.type === "quote") return (
    <div style={{ ...st.quoteBlock, margin: "20px 0", ...st.fadeUp, animationDelay: delay }}>
      <p style={st.quoteText}>"{block.value}"</p>
      {block.attr && <p style={st.quoteAttr}>— {block.attr}</p>}
    </div>
  );

  if (block.type === "values") return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "12px 0 20px", ...st.fadeUp, animationDelay: delay }}>
      {block.items.map((v, i) => (
        <div key={i} style={{ padding: "14px 18px", background: C.cream, borderRadius: 8, border: `1px solid ${C.lightGray}` }}>
          <div style={{ fontFamily: "var(--sans)", fontSize: 14, fontWeight: 500, color: C.dark, marginBottom: 3 }}>{v.title}</div>
          <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{v.desc}</div>
        </div>
      ))}
    </div>
  );

  if (block.type === "models") return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, margin: "12px 0 20px", ...st.fadeUp, animationDelay: delay }}>
      {block.items.map((m, i) => (
        <div key={i} style={{ padding: "16px 20px", background: C.cream, borderRadius: 10, borderLeft: `3px solid ${m.color}`, border: `1px solid ${C.lightGray}`, borderLeftWidth: 3, borderLeftColor: m.color }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <span style={{ fontFamily: "var(--serif)", fontSize: 18, color: m.color }}>{m.name}</span>
            <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: m.color, background: m.color + "12", padding: "2px 8px", borderRadius: 10 }}>{m.tag}</span>
          </div>
          <p style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: C.muted, lineHeight: 1.6, margin: 0 }}>{m.desc}</p>
        </div>
      ))}
    </div>
  );

  if (block.type === "scenario") return (
    <div style={{ margin: "12px 0 20px", background: C.cream, borderRadius: 12, border: `1px solid ${C.lightGray}`, overflow: "hidden", ...st.fadeUp, animationDelay: delay }}>
      <div style={{ padding: "14px 20px", borderBottom: `1px solid ${C.lightGray}` }}>
        <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: C.faint, textTransform: "uppercase", marginBottom: 4 }}>Example</div>
        <div style={{ fontFamily: "var(--serif)", fontSize: 17, color: C.dark }}>{block.title}</div>
      </div>
      {block.steps.map((step, i) => (
        <div key={i} style={{ display: "flex", gap: 14, padding: "11px 20px", borderBottom: i < block.steps.length - 1 ? `1px solid ${C.lightGray}` : "none", alignItems: "flex-start" }}>
          <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: C.orange, background: C.orange + "12", padding: "3px 8px", borderRadius: 4, minWidth: 48, textAlign: "center", fontWeight: 500, marginTop: 1 }}>{step.layer}</span>
          <span style={{ fontFamily: "var(--sans)", fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{step.detail}</span>
        </div>
      ))}
    </div>
  );

  if (block.type === "patterns") return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "12px 0 20px", ...st.fadeUp, animationDelay: delay }}>
      {block.items.map((p, i) => (
        <div key={i} style={{ padding: "14px 16px", background: C.cream, borderRadius: 10, border: `1px solid ${C.lightGray}` }}>
          <div style={{ fontFamily: "var(--serif)", fontSize: 14, color: C.dark, marginBottom: 5 }}>{p.name}</div>
          <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: C.muted, lineHeight: 1.5 }}>{p.desc}</div>
        </div>
      ))}
    </div>
  );

  if (block.type === "reflect") return (
    <div style={{ margin: "16px 0 20px", padding: "20px 24px", background: C.orange + "06", borderRadius: 10, border: `1px solid ${C.orange}20`, ...st.fadeUp, animationDelay: delay }}>
      <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: C.orange, textTransform: "uppercase", marginBottom: 8 }}>Pause and think</div>
      <p style={{ fontFamily: "var(--serif)", fontSize: 15, fontStyle: "italic", color: C.muted, lineHeight: 1.6, margin: "0 0 12px" }}>{block.prompt}</p>
      {CHAT_ENABLED ? (
        <button onClick={() => onReflect(block.prompt)} style={{ fontFamily: "var(--sans)", fontSize: 12, color: C.orange, background: "transparent", border: `1px solid ${C.orange}30`, borderRadius: 6, padding: "7px 16px", cursor: "pointer", transition: "all 0.2s" }}
          onMouseEnter={e => { e.currentTarget.style.background = C.orange + "10"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
        >Think through this with Claude →</button>
      ) : (
        <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: C.faint }}>Chat available in internal version</span>
      )}
    </div>
  );

  return null;
}

// ─── MAIN APP ───
export default function App() {
  const [phase, setPhase] = useState("loading");
  const [foundationStep, setFoundationStep] = useState(0);
  const [path, setPath] = useState(null);
  const [activeChapter, setActiveChapter] = useState(null);
  const [completed, setCompleted] = useState(new Set());
  const [foundationsDone, setFoundationsDone] = useState(false);
  const [chatPrompt, setChatPrompt] = useState(null);
  const contentRef = useRef(null);

  // Load saved progress
  useEffect(() => {
    const data = loadProgress();
    if (data.foundationsDone) setFoundationsDone(true);
    if (data.path) setPath(data.path);
    if (data.completed?.length) setCompleted(new Set(data.completed));
    if (data.foundationsDone && data.path) setPhase("hub");
    else if (data.foundationsDone) setPhase("path-select");
    else setPhase("welcome");
  }, []);

  // Save progress on changes
  useEffect(() => {
    if (phase === "loading") return;
    saveProgress({ foundationsDone, path, completed: [...completed] });
  }, [foundationsDone, path, completed, phase]);

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTo({ top: 0, behavior: "smooth" });
  }, [foundationStep, phase, activeChapter]);

  const openReflect = (prompt) => {
    setChatPrompt(`I'm going through Anthropic Applied AI onboarding. Here's what I'm reflecting on: "${prompt}" — Help me think through this. Ask me follow-up questions to sharpen my thinking. Be a thoughtful colleague, not a lecturer.`);
  };

  if (phase === "loading") return <div style={{ minHeight: "100vh", background: C.bg }} />;

  const progress = Math.round((completed.size / CHAPTERS.length) * 100);
  const currentFoundation = FOUNDATIONS[foundationStep];

  return (
    <div style={st.page} ref={contentRef}>
      <ProgressIndicator foundationsDone={foundationsDone} foundationStep={foundationStep} totalFoundations={FOUNDATIONS.length} completedChapters={completed.size} totalChapters={CHAPTERS.length} />
      {chatPrompt && CHAT_ENABLED && <ClaudeChat prompt={chatPrompt} onClose={() => setChatPrompt(null)} />}

      {/* ═══ WELCOME ═══ */}
      {phase === "welcome" && (
        <div style={st.container}>
          <div style={{ ...st.fadeUp, animationDelay: "0s" }}>
            <div style={st.eyebrow}>Anthropic</div>
            <div style={{ height: 2, width: 48, background: C.orange, margin: "16px 0 36px", borderRadius: 1 }} />
          </div>
          <div style={{ ...st.fadeUp, animationDelay: "0.2s" }}>
            <h1 style={st.heroTitle}>Applied AI team<br /><span style={{ color: C.orange }}>onboarding.</span></h1>
            <p style={st.heroBody}>This experience will give you the foundation you need — how our products work, how they compose, and how the best on this team think about customer solutions. Then you'll build.</p>
          </div>
          <div style={{ ...st.quoteBlock, margin: "40px 0 48px", ...st.fadeUp, animationDelay: "0.35s" }}>
            <p style={st.quoteText}>"We strive to make decisions that maximize positive outcomes for humanity in the long run. This means we're willing to be very bold."</p>
            <p style={st.quoteAttr}>— Anthropic values</p>
          </div>
          <div style={{ ...st.fadeUp, animationDelay: "0.5s" }}>
            <button onClick={() => setPhase("foundations")} style={st.primaryBtn}
              onMouseEnter={e => e.currentTarget.style.opacity = "0.88"}
              onMouseLeave={e => e.currentTarget.style.opacity = "1"}
            >Begin core foundations →</button>
            <p style={{ fontFamily: "var(--mono)", fontSize: 11, color: C.faint, marginTop: 12 }}>~25 minutes · 5 sections · then you'll choose your path</p>
          </div>
        </div>
      )}

      {/* ═══ FOUNDATIONS ═══ */}
      {phase === "foundations" && (
        <>
          <div style={st.topBar}>
            <div style={st.topBarInner}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: C.faint, textTransform: "uppercase" }}>Core foundations</div>
              <div style={{ display: "flex", gap: 3 }}>
                {FOUNDATIONS.map((_, i) => <div key={i} style={{ width: i === foundationStep ? 20 : 8, height: 3, borderRadius: 2, background: i <= foundationStep ? C.orange : C.lightGray, transition: "all 0.3s" }} />)}
              </div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: C.faint }}>{foundationStep + 1}/{FOUNDATIONS.length}</div>
            </div>
            <div style={st.tabRow}>
              {FOUNDATIONS.map((f, i) => (
                <button key={f.id} onClick={() => setFoundationStep(i)} style={{ ...st.tab, color: i === foundationStep ? C.orange : C.faint, borderBottomColor: i === foundationStep ? C.orange : "transparent", fontWeight: i === foundationStep ? 500 : 400 }}>{f.label}</button>
              ))}
            </div>
          </div>
          <div style={{ ...st.container, paddingTop: 116 }} key={currentFoundation.id}>
            <h2 style={{ ...st.foundationTitle, ...st.fadeUp }}>{currentFoundation.title}</h2>
            {currentFoundation.content.map((block, idx) => <ContentBlock key={idx} block={block} idx={idx} onReflect={openReflect} />)}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 36, paddingTop: 20, borderTop: `1px solid ${C.lightGray}` }}>
              {foundationStep > 0 ? <button onClick={() => setFoundationStep(foundationStep - 1)} style={st.navBtn}>← Previous</button> : <div />}
              {foundationStep === FOUNDATIONS.length - 1 ? (
                <button onClick={() => { setFoundationsDone(true); setPhase("path-select"); }} style={st.primaryBtn}
                  onMouseEnter={e => e.currentTarget.style.opacity = "0.88"} onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                >Choose your path →</button>
              ) : (
                <button onClick={() => setFoundationStep(foundationStep + 1)} style={st.primaryBtn}
                  onMouseEnter={e => e.currentTarget.style.opacity = "0.88"} onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                >Continue →</button>
              )}
            </div>
          </div>
        </>
      )}

      {/* ═══ PATH SELECT ═══ */}
      {phase === "path-select" && (
        <div style={st.container}>
          <div style={{ ...st.fadeUp }}>
            <div style={st.eyebrow}>Foundations complete</div>
            <div style={{ height: 2, width: 48, background: C.green, margin: "16px 0 32px", borderRadius: 1 }} />
            <h1 style={{ ...st.heroTitle, fontSize: 38 }}>Now choose<br /><span style={{ color: C.orange }}>your path.</span></h1>
            <p style={st.heroBody}>Six chapters ahead. Your path shapes how content is framed — an SA gets deeper technical context, a TAM gets more relationship framing. Everyone builds the same capabilities.</p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 36 }}>
            {PATHS.map((p, i) => (
              <button key={p.id} onClick={() => { setPath(p.id); setTimeout(() => setPhase("hub"), 300); }}
                style={{ ...st.pathCard, ...st.fadeUp, animationDelay: `${0.3 + i * 0.08}s` }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = C.orange; e.currentTarget.style.background = C.orange + "04"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = C.lightGray; e.currentTarget.style.background = C.bg; }}
              >
                <div>
                  <div style={{ fontFamily: "var(--sans)", fontSize: 15, fontWeight: 500, color: C.dark, marginBottom: 2 }}>{p.label}</div>
                  <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: C.faint }}>{p.desc}</div>
                </div>
                <span style={{ color: C.orange, fontSize: 18, fontWeight: 300 }}>→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ═══ CHAPTER DETAIL ═══ */}
      {phase === "chapter" && activeChapter && (() => {
        const ch = CHAPTERS.find(c => c.id === activeChapter);
        const isComplete = completed.has(ch.id);
        const selectedPath = PATHS.find(p => p.id === path);
        return (
          <div style={st.container}>
            <button onClick={() => { setActiveChapter(null); setPhase("hub"); }} style={st.navBtn}>← All chapters</button>
            <div style={{ ...st.fadeUp, marginTop: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 8 }}>
                <span style={{ fontFamily: "var(--serif)", fontSize: 52, color: ch.color, lineHeight: 1, opacity: 0.25 }}>{ch.number}</span>
                <div style={st.eyebrow}>Chapter {ch.id} of 6</div>
              </div>
              <h1 style={{ fontFamily: "var(--serif)", fontSize: 36, fontWeight: 400, color: C.dark, margin: "0 0 8px" }}>{ch.title}</h1>
              <p style={{ ...st.bodyText, maxWidth: 540, fontSize: 16, marginBottom: 28 }}>{ch.subtitle}</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24, ...st.fadeUp, animationDelay: "0.1s" }}>
              <div style={st.statCard}><div style={st.statLabel}>Duration</div><div style={st.statValue}>{ch.time}</div></div>
              <div style={st.statCard}><div style={st.statLabel}>You'll produce</div><div style={st.statValue}>{ch.output}</div></div>
            </div>
            <div style={{ marginBottom: 24, ...st.fadeUp, animationDelay: "0.2s" }}>
              <div style={st.statLabel}>Capabilities</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {ch.skills.map(sk => <span key={sk} style={{ fontFamily: "var(--sans)", fontSize: 12, fontWeight: 500, padding: "5px 12px", borderRadius: 16, border: `1px solid ${ch.color}40`, color: ch.color, background: ch.color + "08" }}>{sk}</span>)}
              </div>
            </div>
            <div style={{ background: C.cream, borderRadius: 10, padding: "22px 24px", borderLeft: `3px solid ${ch.color}`, marginBottom: 20, ...st.fadeUp, animationDelay: "0.3s" }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: ch.color, textTransform: "uppercase", marginBottom: 8 }}>The challenge</div>
              <p style={{ fontFamily: "var(--serif)", fontSize: 17, lineHeight: 1.6, color: C.dark, margin: 0 }}>{ch.challenge}</p>
            </div>
            <div style={{ display: "flex", gap: 12, ...st.fadeUp, animationDelay: "0.4s" }}>
              {CHAT_ENABLED ? (
                <button onClick={() => {
                  setChatPrompt(`I'm starting Chapter ${ch.id}: "${ch.title}" from Applied AI onboarding. My role: ${selectedPath?.label}. The challenge: "${ch.challenge}" — guide me interactively like a senior colleague. Ask questions, push my thinking, give real feedback. Don't lecture.`);
                }} style={{ ...st.primaryBtnCustom, background: ch.color }}
                  onMouseEnter={e => e.currentTarget.style.opacity = "0.88"} onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                >{isComplete ? "Revisit" : "Start building"} →</button>
              ) : (
                <div style={{ flex: 1, fontFamily: "var(--mono)", fontSize: 12, color: C.faint, background: C.cream, borderRadius: 8, padding: "14px 24px", textAlign: "center", border: `1px solid ${C.lightGray}` }}>Chat available in internal version</div>
              )}
              {!isComplete && (
                <button onClick={() => setCompleted(prev => new Set([...prev, ch.id]))} style={st.secondaryBtn}
                  onMouseEnter={e => e.currentTarget.style.borderColor = C.gray} onMouseLeave={e => e.currentTarget.style.borderColor = C.lightGray}
                >Mark complete</button>
              )}
            </div>
          </div>
        );
      })()}

      {/* ═══ HUB ═══ */}
      {phase === "hub" && (
        <div style={st.container}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 44, ...st.fadeUp }}>
            <div>
              <div style={st.eyebrow}>{PATHS.find(p => p.id === path)?.label} path</div>
              <h1 style={{ fontFamily: "var(--serif)", fontSize: 32, fontWeight: 400, margin: "4px 0 0", color: C.dark }}>Your chapters</h1>
              <p style={{ fontFamily: "var(--sans)", fontSize: 14, color: C.muted, marginTop: 4, maxWidth: 380 }}>Build real things at every step. Each chapter produces an artifact you'll use in the field.</p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontFamily: "var(--serif)", fontSize: 34, color: C.orange, lineHeight: 1 }}>{progress}%</div>
              <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: C.faint, marginTop: 4 }}>{completed.size}/{CHAPTERS.length}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 3, marginBottom: 40, ...st.fadeUp, animationDelay: "0.1s" }}>
            {CHAPTERS.map(ch => <div key={ch.id} style={{ flex: 1, height: 2, borderRadius: 1, background: completed.has(ch.id) ? ch.color : C.lightGray, transition: "background 0.5s" }} />)}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {CHAPTERS.map((ch, i) => {
              const done = completed.has(ch.id);
              return (
                <button key={ch.id} onClick={() => { setActiveChapter(ch.id); setPhase("chapter"); }}
                  style={{ ...st.chapterRow, ...st.fadeUp, animationDelay: `${0.15 + i * 0.06}s` }}
                  onMouseEnter={e => { e.currentTarget.style.background = C.orange + "03"; e.currentTarget.querySelector("[data-arrow]").style.opacity = "1"; e.currentTarget.querySelector("[data-arrow]").style.transform = "translateX(4px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.querySelector("[data-arrow]").style.opacity = "0.3"; e.currentTarget.querySelector("[data-arrow]").style.transform = "translateX(0)"; }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 20, flex: 1 }}>
                    <span style={{ fontFamily: "var(--serif)", fontSize: 26, color: done ? ch.color : C.lightGray, lineHeight: 1, minWidth: 34, transition: "color 0.3s" }}>{ch.number}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontFamily: "var(--serif)", fontSize: 18, color: C.dark }}>{ch.title}</span>
                        {done && <span style={{ fontSize: 10, fontFamily: "var(--sans)", fontWeight: 500, color: ch.color, background: ch.color + "12", padding: "2px 8px", borderRadius: 10 }}>Complete</span>}
                      </div>
                      <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: C.faint, marginTop: 2 }}>{ch.skills.join(" · ")}</div>
                    </div>
                  </div>
                  <span data-arrow="" style={{ color: C.orange, fontSize: 18, opacity: 0.3, transition: "all 0.25s ease" }}>→</span>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 44, paddingTop: 20, borderTop: `1px solid ${C.lightGray}`, ...st.fadeUp, animationDelay: "0.6s" }}>
            <div style={st.eyebrow}>Your toolkit</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              {CHAPTERS.map(ch => <span key={ch.id} style={{ fontFamily: "var(--mono)", fontSize: 10, padding: "4px 10px", borderRadius: 4, background: completed.has(ch.id) ? ch.color + "10" : C.bg, color: completed.has(ch.id) ? ch.color : C.lightGray, border: `1px solid ${completed.has(ch.id) ? ch.color + "25" : C.lightGray}`, transition: "all 0.4s" }}>{ch.output.split("+")[0].trim()}</span>)}
            </div>
          </div>
          {/* Reset link */}
          <div style={{ marginTop: 32, textAlign: "center" }}>
            <button onClick={() => { setPhase("welcome"); setFoundationsDone(false); setPath(null); setCompleted(new Set()); setFoundationStep(0); setActiveChapter(null); try { localStorage.removeItem("onboarding-progress"); } catch {} }} style={{ fontFamily: "var(--mono)", fontSize: 11, color: C.faint, background: "none", border: "none", cursor: "pointer", opacity: 0.5, textDecoration: "underline" }}>Reset all progress</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── STYLES ───
const st = {
  page: { minHeight: "100vh", background: C.bg, color: C.dark, fontFamily: "var(--sans)" },
  container: { maxWidth: 640, margin: "0 auto", padding: "56px 28px 80px" },
  fadeUp: { opacity: 0, animation: "fadeUp 0.7s ease forwards" },
  eyebrow: { fontFamily: "var(--mono)", fontSize: 11, letterSpacing: 2.5, color: C.faint, textTransform: "uppercase" },
  heroTitle: { fontFamily: "var(--serif)", fontSize: 42, fontWeight: 400, lineHeight: 1.12, margin: "0 0 20px", color: C.dark, letterSpacing: -0.5 },
  heroBody: { fontFamily: "var(--sans)", fontSize: 16, lineHeight: 1.7, color: C.muted, maxWidth: 500, margin: 0 },
  bodyText: { fontFamily: "var(--sans)", fontSize: 14.5, lineHeight: 1.72, color: C.muted, margin: "0 0 16px" },
  sectionHeading: { fontFamily: "var(--serif)", fontSize: 20, fontWeight: 400, color: C.dark, margin: "28px 0 12px" },
  quoteBlock: { borderLeft: `2px solid ${C.lightGray}`, paddingLeft: 20 },
  quoteText: { fontFamily: "var(--serif)", fontSize: 15.5, fontStyle: "italic", lineHeight: 1.65, color: C.muted, margin: 0 },
  quoteAttr: { fontFamily: "var(--sans)", fontSize: 12, color: C.faint, marginTop: 8 },
  topBar: { position: "fixed", top: 3, left: 0, right: 0, background: C.bg, zIndex: 10, borderBottom: `1px solid ${C.lightGray}` },
  topBarInner: { maxWidth: 640, margin: "0 auto", padding: "10px 28px", display: "flex", justifyContent: "space-between", alignItems: "center" },
  tabRow: { maxWidth: 640, margin: "0 auto", padding: "0 28px", display: "flex" },
  tab: { fontFamily: "var(--sans)", fontSize: 12, background: "none", border: "none", borderBottom: "2px solid transparent", padding: "8px 14px", cursor: "pointer", transition: "all 0.2s", color: C.faint },
  foundationTitle: { fontFamily: "var(--serif)", fontSize: 32, fontWeight: 400, color: C.dark, margin: "0 0 24px" },
  primaryBtn: { fontFamily: "var(--sans)", fontSize: 14, fontWeight: 500, color: C.bg, background: C.orange, border: "none", borderRadius: 8, padding: "14px 28px", cursor: "pointer", transition: "opacity 0.2s", letterSpacing: 0.3 },
  primaryBtnCustom: { flex: 1, fontFamily: "var(--sans)", fontSize: 14, fontWeight: 500, color: C.bg, border: "none", borderRadius: 8, padding: "14px 24px", cursor: "pointer", transition: "opacity 0.2s" },
  secondaryBtn: { background: "transparent", color: C.muted, border: `1px solid ${C.lightGray}`, borderRadius: 8, padding: "14px 20px", fontSize: 13, cursor: "pointer", fontFamily: "var(--sans)", transition: "all 0.2s" },
  navBtn: { background: "none", border: "none", color: C.faint, cursor: "pointer", fontSize: 13, fontFamily: "var(--sans)", padding: 0 },
  pathCard: { display: "flex", alignItems: "center", justifyContent: "space-between", background: C.bg, border: `1px solid ${C.lightGray}`, borderRadius: 10, padding: "16px 20px", cursor: "pointer", textAlign: "left", width: "100%", transition: "all 0.25s" },
  chapterRow: { display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", border: "none", borderBottom: "1px solid #f0ede6", padding: "18px 8px", cursor: "pointer", textAlign: "left", width: "100%", transition: "background 0.25s", fontFamily: "var(--sans)" },
  statCard: { background: C.cream, borderRadius: 10, padding: "14px 18px", border: `1px solid ${C.lightGray}` },
  statLabel: { fontFamily: "var(--mono)", fontSize: 10, letterSpacing: 2, color: C.faint, textTransform: "uppercase" },
  statValue: { fontFamily: "var(--sans)", fontSize: 13.5, color: C.dark, marginTop: 6, lineHeight: 1.5 },
};
