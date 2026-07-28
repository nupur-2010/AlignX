import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ChatListPanel } from "./ChatListPanel.jsx";

export const ChatLayout = ({ children }) => {
  const [chatListOpen, setChatListOpen] = useState(false);

  return (
    <div className="flex h-full overflow-hidden relative">
      {/* Desktop ChatListPanel */}
      <div className="hidden md:flex">
        <ChatListPanel />
      </div>

      {/* Mobile ChatListPanel overlay */}
      {chatListOpen && (
        <>
          <div
            className="fixed inset-0 bg-[var(--ax-bg)]/80 z-20 md:hidden"
            onClick={() => setChatListOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 z-30 w-80 md:hidden">
            <ChatListPanel />
          </div>
        </>
      )}

      {/* Toggle button for mobile */}
      <button
        className="md:hidden absolute left-2 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-all"
        onClick={() => setChatListOpen((v) => !v)}
        aria-label="Toggle chat list"
      >
        {chatListOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      </button>

      <div className="flex-1 min-w-0 border-l border-[var(--ax-border)]">
        {children}
      </div>
    </div>
  );
};
