import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  useEditor, useValue, TldrawUiContextualToolbar, Box,
} from "@tldraw/tldraw";
import {
  Bold, Italic, Underline, Strikethrough,
  List, ListOrdered, CheckSquare, Code, Link as LinkIcon,
} from "lucide-react";

// ─── 14 strictly distinct, maximally separated colours ───────────────────────
export const T = {
  select:    { ring: "var(--ax-gradient-4)", bg: "color-mix(in oklab, var(--ax-gradient-4), transparent 85%)",  text: "var(--ax-gradient-4)", border: "color-mix(in oklab, var(--ax-gradient-4), transparent 55%)"  },
  hand:      { ring: "#f97316", bg: "rgba(249,115,22,0.15)",  text: "#fdba74", border: "rgba(249,115,22,0.45)"  },
  draw:      { ring: "var(--ax-primary-500)", bg: "color-mix(in oklab, var(--ax-primary-500), transparent 85%)",  text: "var(--ax-primary-300)", border: "color-mix(in oklab, var(--ax-primary-500), transparent 55%)"  },
  highlight: { ring: "#84cc16", bg: "rgba(132,204,22,0.15)",  text: "#bef264", border: "rgba(132,204,22,0.45)"  },
  laser:     { ring: "#f43f5e", bg: "rgba(244,63,94,0.15)",   text: "#fda4af", border: "rgba(244,63,94,0.45)"   },
  eraser:    { ring: "#06b6d4", bg: "rgba(6,182,212,0.15)",   text: "#67e8f9", border: "rgba(6,182,212,0.45)"   },
  line:      { ring: "#f59e0b", bg: "rgba(245,158,11,0.15)",  text: "#fcd34d", border: "rgba(245,158,11,0.45)"  },
  arrow:     { ring: "var(--ax-primary-500)", bg: "color-mix(in oklab, var(--ax-primary-500), transparent 85%)",  text: "var(--ax-primary-400)", border: "color-mix(in oklab, var(--ax-primary-500), transparent 55%)"  },
  text:      { ring: "#10b981", bg: "rgba(16,185,129,0.15)",  text: "#6ee7b7", border: "rgba(16,185,129,0.45)"  },
  note:      { ring: "#ec4899", bg: "rgba(236,72,153,0.15)",  text: "#f9a8d4", border: "rgba(236,72,153,0.45)"  },
  frame:     { ring: "#14b8a6", bg: "rgba(20,184,166,0.15)",  text: "#5eead4", border: "rgba(20,184,166,0.45)"  },
  geo:       { ring: "#ef4444", bg: "rgba(239,68,68,0.15)",   text: "#fca5a5", border: "rgba(239,68,68,0.45)"   },
  upload:    { ring: "var(--ax-primary-500)", bg: "color-mix(in oklab, var(--ax-primary-500), transparent 85%)",  text: "var(--ax-primary-300)", border: "color-mix(in oklab, var(--ax-primary-500), transparent 55%)"  },
  heading:   { ring: "#eab308", bg: "rgba(234,179,8,0.15)",   text: "#fde047", border: "rgba(234,179,8,0.45)"   },
  code:      { ring: "var(--ax-text-tertiary)", bg: "color-mix(in oklab, var(--ax-surface-hover), transparent 85%)",    text: "var(--ax-text-primary)", border: "color-mix(in oklab, var(--ax-text-tertiary), transparent 60%)"   },
  table:     { ring: "#8b5cf6", bg: "rgba(139,92,246,0.15)",  text: "#c4b5fd", border: "rgba(139,92,246,0.45)"   },
};

const RT = [
  T.select,    // Bold
  T.laser,     // Italic
  T.eraser,    // Underline
  T.draw,      // Strike
  T.text,      // Code
  T.hand,      // Link
  T.arrow,     // Bullet
  T.geo,       // Ordered
  T.highlight, // Checklist
];

// ─── Rich Text Toolbar ────────────────────────────────────────────────────────
export function CustomRichTextToolbar() {
  const editor = useEditor();
  const textEditor = useValue("textEditor", () => editor?.getRichTextEditor(), [editor]);
  const [, forceUpdate] = useState(0);
  const [currentSelection, setCurrentSelection] = useState(null);
  const [isMousingDown] = useState(false);
  const [showUrlPopup, setShowUrlPopup] = useState(false);
  const [urlPopupPos, setUrlPopupPos] = useState({ top: 0, left: 0 });
  const [urlValue, setUrlValue] = useState("");
  const toolbarRef = useRef(null);

  useEffect(() => {
    if (!textEditor) return;
    const onSel = ({ editor: te }) => setCurrentSelection(te.state.selection);
    textEditor.on("selectionUpdate", onSel);
    onSel({ editor: textEditor });
    return () => textEditor.off("selectionUpdate", onSel);
  }, [textEditor]);

  useEffect(() => {
    if (!textEditor) return;
    const upd = () => forceUpdate(n => n + 1);
    textEditor.on("update", upd);
    textEditor.on("selectionUpdate", upd);
    return () => { textEditor.off("update", upd); textEditor.off("selectionUpdate", upd); };
  }, [textEditor]);

  const getSelectionBounds = useCallback(() => {
    const sel = window.getSelection();
    if (!currentSelection || !sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const boxes = [];
    for (let i = 0; i < sel.rangeCount; i++) {
      const r = sel.getRangeAt(i).getBoundingClientRect();
      boxes.push(new Box(r.x, r.y, r.width, r.height));
    }
    return boxes.length ? Box.Common(boxes) : undefined;
  }, [currentSelection]);

  if (!textEditor) return null;

  const buttons = [
    { Icon: Bold,          act: () => textEditor.chain().focus().toggleBold().run(),          active: () => textEditor?.isActive("bold"),        label: "Bold"         },
    { Icon: Italic,        act: () => textEditor.chain().focus().toggleItalic().run(),        active: () => textEditor?.isActive("italic"),      label: "Italic"       },
    { Icon: Underline,     act: () => textEditor.chain().focus().toggleUnderline().run(),     active: () => textEditor?.isActive("underline"),   label: "Underline"    },
    { Icon: Strikethrough, act: () => textEditor.chain().focus().toggleStrike().run(),        active: () => textEditor?.isActive("strike"),      label: "Strike"       },
    { Icon: Code,          act: () => textEditor.chain().focus().toggleCode().run(),          active: () => textEditor?.isActive("code"),        label: "Code"         },
    { Icon: LinkIcon,      act: () => {
        if (textEditor.isActive("link")) { textEditor.chain().focus().unsetLink().run(); }
        else {
          if (toolbarRef.current) { const r = toolbarRef.current.getBoundingClientRect(); setUrlPopupPos({ top: r.top, left: r.left }); }
          setShowUrlPopup(true);
        }
      }, active: () => textEditor?.isActive("link"), label: "Link" },
    { Icon: List,          act: () => textEditor.chain().focus().toggleBulletList().run(),    active: () => textEditor?.isActive("bulletList"),  label: "Bullet List"  },
    { Icon: ListOrdered,   act: () => textEditor.chain().focus().toggleOrderedList().run(),   active: () => textEditor?.isActive("orderedList"), label: "Ordered List" },
    { Icon: CheckSquare,   act: () => textEditor.chain().focus().toggleTaskList().run(),      active: () => textEditor?.isActive("taskList"),    label: "Checklist"    },
  ];

  const cycleHeading = () => {
    if (!textEditor?.view) return;
    if (textEditor.isActive("heading", { level: 1 }))      textEditor.chain().focus().toggleHeading({ level: 2 }).run();
    else if (textEditor.isActive("heading", { level: 2 })) textEditor.chain().focus().toggleHeading({ level: 3 }).run();
    else if (textEditor.isActive("heading", { level: 3 })) textEditor.chain().focus().setParagraph().run();
    else                                                    textEditor.chain().focus().toggleHeading({ level: 1 }).run();
  };

  const headingLabel = textEditor.isActive("heading", { level: 1 }) ? "H1"
    : textEditor.isActive("heading", { level: 2 }) ? "H2"
    : textEditor.isActive("heading", { level: 3 }) ? "H3" : "H";
  const headingActive = textEditor.isActive("heading");

  const handleSetUrl = () => {
    const url = urlValue.trim();
    if (url) textEditor.chain().focus().unsetLink().setLink({ href: url }).run();
    setShowUrlPopup(false);
    setUrlValue("");
  };

  return (
    <>
      {showUrlPopup && createPortal(
        <>
          <div className="fixed inset-0 z-9999" onClick={() => { setShowUrlPopup(false); setUrlValue(""); }} />
          <div className="fixed z-10000 rounded-2xl shadow-2xl p-2.5 flex items-center gap-2"
            style={{ top: urlPopupPos.top - 56, left: urlPopupPos.left, background: "color-mix(in oklab, var(--ax-bg-elevated), transparent 3%)", border: "1px solid color-mix(in oklab, var(--ax-primary-500), transparent 70%)", boxShadow: "0 0 0 1px color-mix(in oklab, var(--ax-primary-500), transparent 90%), 0 24px 60px rgba(0,0,0,0.8)" }}>
            <input autoFocus value={urlValue} onChange={e => setUrlValue(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleSetUrl(); if (e.key === "Escape") { setShowUrlPopup(false); setUrlValue(""); } }}
              placeholder="https://..." className="bg-surface/80 border border-border-strong/60 focus:border-primary-500/60 text-(--ax-text-primary) text-sm rounded-xl px-3 py-1.5 w-64 outline-none placeholder:text-text-tertiary" />
            <button onClick={handleSetUrl} className="px-3 py-1.5 text-sm font-semibold text-white rounded-xl"
              style={{ background: "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-500))", boxShadow: "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 70%)" }}>Set</button>
          </div>
        </>,
        document.body
      )}
      <TldrawUiContextualToolbar className="tlui-rich-text__toolbar" getSelectionBounds={getSelectionBounds}
        isMousingDown={isMousingDown} changeOnlyWhenYChanges={true} label="Rich text toolbar">
        <div ref={toolbarRef} className="flex items-center gap-0.5 p-1.5 rounded-2xl"
          style={{ background: "color-mix(in oklab, var(--ax-bg-elevated), transparent 4%)", border: "1px solid color-mix(in oklab, var(--ax-primary-500), transparent 78%)", boxShadow: "0 0 0 1px color-mix(in oklab, var(--ax-primary-500), transparent 93%), 0 20px 60px rgba(0,0,0,0.8)" }}>
          {buttons.map((btn, idx) => {
            const isActive = btn.active?.() || false;
            const col = RT[idx];
            return (
              <button key={idx} onPointerDown={e => e.preventDefault()} onClick={() => btn.act()}
                className="w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-200"
                style={isActive ? { background: col.bg, color: col.text, border: `1px solid ${col.border}`, boxShadow: `0 0 10px ${col.ring}30` }
                  : { background: "transparent", color: "var(--ax-text-tertiary)", border: "1px solid transparent" }}
                onMouseEnter={e => { if (!btn.active?.()) { e.currentTarget.style.background = "color-mix(in oklab, var(--ax-surface-hover), transparent 40%)"; e.currentTarget.style.color = "var(--ax-text-secondary)"; } }}
                onMouseLeave={e => { if (!btn.active?.()) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; } }}>
                <btn.Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
          
          <button onPointerDown={e => e.preventDefault()} onClick={cycleHeading}
            className="w-8 h-8 flex items-center justify-center rounded-xl transition-all text-xs font-bold"
            style={headingActive ? { background: T.heading.bg, color: T.heading.text, border: `1px solid ${T.heading.border}`, boxShadow: `0 0 10px ${T.heading.ring}30` }
              : { background: "transparent", color: "var(--ax-text-tertiary)", border: "1px solid transparent" }}>
            {headingLabel}
          </button>
        </div>
      </TldrawUiContextualToolbar>
    </>
  );
}
