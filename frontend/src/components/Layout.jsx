import { useState, useRef, useCallback } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "./Sidebar.jsx";

export const Layout = ({ children, showSidebar = false }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pos, setPos] = useState({ top: 12, right: 12 });

  const drag = useRef({ active: false, wasDragged: false, startX: 0, startY: 0, origTop: 0, origRight: 0 });

  const startDrag = useCallback((clientX, clientY) => {
    drag.current.active = true;
    drag.current.wasDragged = false;
    drag.current.startX = clientX;
    drag.current.startY = clientY;
    drag.current.origTop = pos.top;
    drag.current.origRight = pos.right;
  }, [pos]);

  const onDrag = useCallback((clientX, clientY) => {
    if (!drag.current.active) return;
    const dx = clientX - drag.current.startX;
    const dy = clientY - drag.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.current.wasDragged = true;
    setPos({
      top: Math.max(0, drag.current.origTop + dy),
      right: Math.max(0, drag.current.origRight - dx),
    });
  }, []);

  const endDrag = useCallback(() => {
    drag.current.active = false;
  }, []);

  const handleMouseDown = useCallback((e) => {
    startDrag(e.clientX, e.clientY);
    const onMove = (ev) => onDrag(ev.clientX, ev.clientY);
    const onUp = () => { endDrag(); document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [startDrag, onDrag, endDrag]);

  const handleTouchStart = useCallback((e) => {
    const t = e.touches[0];
    startDrag(t.clientX, t.clientY);
    const onMove = (ev) => { ev.preventDefault(); onDrag(ev.touches[0].clientX, ev.touches[0].clientY); };
    const onEnd = () => { endDrag(); document.removeEventListener("touchmove", onMove); document.removeEventListener("touchend", onEnd); };
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
  }, [startDrag, onDrag, endDrag]);

  const handleClick = useCallback(() => {
    if (drag.current.wasDragged) return;
    setMobileMenuOpen(true);
  }, []);

  return (
    <div className="h-screen bg-(--ax-bg) text-(--ax-text-primary) flex">
      {showSidebar && <Sidebar />}

      {/* Mobile sidebar overlay */}
      {showSidebar && mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-[var(--ax-bg)]/80 z-50 lg:hidden animate-[fadeIn_0.15s_ease-out]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed top-0 left-0 bottom-0 z-50 lg:hidden ax-animate-slide-in-left">
            <Sidebar overlay onClose={() => setMobileMenuOpen(false)} />
          </div>
        </>
      )}

      {/* Mobile hamburger button — hidden when sidebar overlay is open */}
      {showSidebar && !mobileMenuOpen && (
        <button
          className="lg:hidden fixed z-[60] p-2 rounded-xl bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)] shadow-lg transition-colors cursor-grab active:cursor-grabbing select-none"
          style={{ top: pos.top, right: pos.right }}
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}

      <div className="flex-1 flex flex-col min-w-0 relative">
        <main className="flex-1 overflow-y-auto min-h-0">{children}</main>
      </div>
    </div>
  );
};
