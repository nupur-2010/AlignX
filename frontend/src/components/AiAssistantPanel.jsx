import { useState, useRef, useEffect } from "react";
import { ChevronRight, Send, Bot, Sparkles } from "lucide-react";
import { queryBoardAi } from "../lib/boardApi.js";

export const AiAssistantPanel = ({ boardId, onClose, collapsed, onGetSnapshot }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: text }]);
    setIsLoading(true);
    try {
      const history = messages.map(({ role, content }) => ({ role, content }));
      const snapshotData = typeof onGetSnapshot === "function" ? onGetSnapshot() : undefined;
      const snapshot = snapshotData?.snapshot;
      const currentPageId = snapshotData?.currentPageId;
      console.log("[AI] Sending query:", { query: text, historyLength: history.length, hasSnapshot: !!snapshot, currentPageId });
      const res = await queryBoardAi(boardId, { query: text, history, snapshot, currentPageId });
      const reply = res?.data?.reply || "Sorry, I couldn't generate a response.";
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      console.error("AI query error:", e?.response?.status, e?.response?.data || e?.message || e);
      setMessages(prev => [...prev, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div style={{ display: 'contents' }}>
      {!collapsed && (
        <div
          className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-1002 w-[80vw] max-w-75 sm:w-75 h-[65vh] max-h-[80vh] sm:max-h-175 flex flex-col rounded-2xl overflow-hidden border"
          style={{
            background: "var(--ax-surface)",
            borderColor: "var(--ax-border)",
          }}
        >
          <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0"
            style={{ borderColor: "var(--ax-border)" }}>
            <div className="flex items-center gap-2">
              <Bot className="w-3.5 h-3.5 text-primary-400" />
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
                Workspace Assistant
              </span>
            </div>
            {onClose && (
              <button onClick={onClose}
                className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-all duration-200 active:scale-90">
                <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 custom-scrollbar-ai">
            {messages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <Sparkles className="w-6 h-6 text-primary-400/50 mb-2" />
                <p className="text-[11px] text-text-tertiary leading-relaxed">
                  Ask me anything about your workspace — get updates, suggestions, ideas, and insights.
                </p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary-500/15 text-primary-200 border border-primary-500/20"
                      : "bg-surface-hover/50 text-text-secondary border border-border/30"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-xl px-3 py-2 bg-surface-hover/50 border border-border/30">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 px-3 py-2 border-t border-border-strong/50">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your workspace..."
                className="flex-1 bg-surface-hover/50 border border-border/30 rounded-xl px-3 py-2 text-xs text-text-secondary placeholder:text-text-tertiary outline-none focus:border-primary-500/40 transition-colors"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="w-8 h-8 flex items-center justify-center rounded-xl bg-primary-500/20 border border-primary-500/30 hover:bg-primary-500/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
              >
                <Send className="w-3.5 h-3.5 text-primary-300" />
              </button>
            </div>
          </div>

          <style>{`
            .custom-scrollbar-ai::-webkit-scrollbar { width: 4px; }
            .custom-scrollbar-ai::-webkit-scrollbar-track { background: transparent; }
            .custom-scrollbar-ai::-webkit-scrollbar-thumb { background: var(--ax-border-strong); border-radius: 999px; }
            .custom-scrollbar-ai::-webkit-scrollbar-thumb:hover { background: var(--ax-text-tertiary); }
          `}</style>
        </div>
      )}
    </div>
  );
};
