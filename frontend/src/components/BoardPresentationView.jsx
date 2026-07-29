import { useState, useEffect, useCallback, useRef, useMemo, memo } from "react";
import { createPortal } from "react-dom";
import { Tldraw, getSnapshot, loadSnapshot, DefaultStylePanelContent, StylePanelContextProvider, useRelevantStyles, tipTapDefaultExtensions } from "@tldraw/tldraw";
import { createShapeId, useEditor } from "@tldraw/editor";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { jsPDF } from "jspdf";
import { track } from "@tldraw/state-react";
import * as Y from "yjs";
import useYjsTldrawBinding from "../hooks/useYjsTldrawBinding.js";
import { ChevronLeft, ChevronRight, Plus, Trash2, MousePointer2, Hand, Pen, Highlighter, Eraser, Minus, ArrowUpRight, Type, StickyNote, Code2, Upload, Frame, Grid3x3, Shapes, Download, Palette } from "lucide-react";
import { saveBoardContent } from "../lib/boardApi";
import { CustomRichTextToolbar, T } from "./RichTextToolbar";
import { CodeBlockShapeUtil } from "../canvas/codeBlockShapeUtil.jsx";
import { FileShapeUtil } from "../canvas/fileShapeUtil.jsx";
import { FileAssetUtil } from "../canvas/fileAssetUtil.js";
import { TableShapeUtil } from "../canvas/tableShapeUtil.jsx";

function genId() {
  return crypto.randomUUID?.() || Math.random().toString(36).slice(2, 11);
}

// ── Style Panel Section (desktop: floating right) ──
function StylePanelSection() {
  const styles = useRelevantStyles();
  if (!styles) return null;
  return createPortal(
    <div className="tlui-style-panel__wrapper" style={{
      position:"fixed", right:5, top:100, zIndex:1002,
      pointerEvents:"all",
      background:"var(--ax-surface)",
      borderRadius:"var(--tl-radius-3, 9px)",
      boxShadow:"0 2px 8px color-mix(in oklab, #000, transparent 85%)",
      maxHeight:"calc(100vh - 116px)", overflowY:"auto", overflowX:"hidden",
      height:"fit-content", margin:0, padding:0,
      "--tl-color-panel":"var(--ax-bg-elevated)",
      "--tl-color-panel-contrast":"var(--ax-surface)",
      "--tl-color-text":"var(--ax-text-primary)",
      "--tl-color-text-1":"var(--ax-text-secondary)",
      "--tl-color-divider":"var(--ax-border)",
      "--tl-color-muted-1":"var(--ax-surface-hover)",
      "--tl-color-muted-2":"color-mix(in oklab, var(--ax-text-primary), transparent 95%)",
      "--tl-color-selected":"var(--ax-primary-500)",
      "--tl-color-focus":"var(--ax-primary-500)",
      "--tl-shadow-1":"0 1px 2px color-mix(in oklab, #000, transparent 75%), 0 1px 3px color-mix(in oklab, #000, transparent 91%)",
      "--tl-shadow-2":"0 2px 6px color-mix(in oklab, #000, transparent 85%)",
      "--tl-radius-3":"9px",
      "--tl-layer-panels":"300",
      "--tl-space-2":"4px",
      "--tl-space-3":"8px",
      "--tl-space-4":"12px",
    }}>
      <div className="tlui-style-panel" style={{ position:"static" }}>
        <StylePanelContextProvider styles={styles}>
          <DefaultStylePanelContent />
        </StylePanelContextProvider>
      </div>
    </div>,
    document.body
  );
}

// ── Mobile Style Panel (palette button + popup, rendered inside <Tldraw> as child, like canvas) ──
function MobileStylePanel() {
  const styles = useRelevantStyles();
  const editor = useEditor();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [tlCss, setTlCss] = useState('');

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!editor) return;
    const container = editor.getContainer();
    const tlEl = container?.closest(".tl-container") || container;
    if (!tlEl) return;
    const cs = getComputedStyle(tlEl);
    const vars = {};
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      if (p.startsWith("--tl-color-")) vars[p] = cs.getPropertyValue(p);
    }
    const css = `.sp-mobile{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';')};}`;
    setTlCss(css);
  }, [editor]);

  if (isMobile) {
    return (
      <>
        {createPortal(
          <button onClick={() => setMobileOpen(p => !p)}
            className="fixed z-1005 w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200 shadow-lg"
            style={{
              top: '100px',
              right: '12px',
              background: mobileOpen ? "var(--ax-surface-hover)" : "var(--ax-surface)",
              border: "1px solid var(--ax-border)",
              color: "var(--ax-text-tertiary)",
            }}>
            <Palette className="w-5 h-5" />
          </button>,
          document.body
        )}
        {mobileOpen && styles && (
          <>
            <div className="fixed inset-0 z-1004" onClick={() => setMobileOpen(false)} />
            {createPortal(
              <div className="sp-mobile fixed z-1006 rounded-2xl p-2 shapes-pop"
                style={{
                  top: '106px',
                  right: '60px',
                  maxHeight: 'calc(100vh - 140px)',
                  overflowY: 'auto',
                  width: '160px',
                  background: "#251f42",
                  border: "1px solid var(--ax-border)",
                  boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
                }}>
                {tlCss && <style>{tlCss}</style>}
                <style>{`.sp-mobile .tlui-label,
.sp-mobile .tlui-toolbar-toggle-group-item:not([data-testid*="style.color"]),
.sp-mobile .tlui-style-panel__dropdown-picker button {
  color: var(--ax-text-primary) !important;
}
.sp-mobile .tlui-style-panel__section {
  border: none !important;
}
.theme-light .sp-mobile {
  background: var(--ax-surface) !important;
  box-shadow: 0 12px 40px rgba(0,0,0,0.10) !important;
}
.theme-eyeshield .sp-mobile {
  background: var(--ax-surface) !important;
  box-shadow: 0 12px 40px rgba(80,60,30,0.12) !important;
}`}</style>
                <StylePanelContextProvider styles={styles}>
                  <DefaultStylePanelContent />
                </StylePanelContextProvider>
              </div>,
              document.body
            )}
          </>
        )}
      </>
    );
  }

  return <StylePanelSection />;
}

const geoIcons = {
  rectangle: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /></svg>,
  ellipse:   <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="12" rx="9" ry="7" /></svg>,
  diamond:   <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,2 22,12 12,22 2,12" /></svg>,
  cloud:     <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 17.5a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 16 9.5a3 3 0 0 1 .5 5.85" /></svg>,
  triangle:  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,3 22,20 2,20" /></svg>,
  trapezoid: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="5,4 19,4 23,21 1,21" /></svg>,
  rhombus:   <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,2 22,12 12,22 2,12" /></svg>,
  oval:      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="12" rx="10" ry="6" /></svg>,
  pentagon:  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,2 22,9 19,20 5,20 2,9" /></svg>,
  hexagon:   <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" /></svg>,
  octagon:   <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" /></svg>,
  star:      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12,2 14.5,9 22,9 16,14 18,21 12,16 6,21 8,14 2,9 9.5,9" /></svg>,
  heart:     <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>,
  "arrow-right": <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>,
  "arrow-left":  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>,
  "arrow-up":    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 11l7-7 7 7" /></svg>,
  "arrow-down":  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 13l7 7 7-7" /></svg>,
  "x-box":    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 9l6 6m0-6l-6 6" /></svg>,
  "check-box": <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 12l3 3 7-7" /></svg>,
};

// ── Slide Top Toolbar (15 tools, horizontal row in header, reactively tracks tool changes) ──
const SlideTopToolbar = track(function SlideTopToolbar({ editor, showMore, setShowMore, lastActionId, setLastActionId }) {
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const fileInputRef = useRef(null);
  const shapesBtnRef = useRef(null);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });
  const geoShapes = [
    "rectangle","ellipse","diamond","cloud","triangle","trapezoid",
    "rhombus","oval","pentagon","hexagon","octagon","star","heart",
    "arrow-right","arrow-left","arrow-up","arrow-down","x-box","check-box",
  ];

  const currentToolId = editorRef.current?.getCurrentToolId();

  const setGeoTool = (geoId) => {
    const ed = editorRef.current;
    if (!ed) return;
    const styles = ed.getInstanceState().stylesForNextShape;
    ed.updateInstanceState({ stylesForNextShape: { ...styles, "tldraw:geo": geoId } });
    ed.setCurrentTool("geo");
    setShowMore(false);
  };

  const handleMediaUpload = (e) => {
    const fileList = e.target.files;
    const ed = editorRef.current;
    if (!fileList?.length || !ed) return;
    const files = Array.from(fileList);
    e.target.value = "";
    const vp = ed.getViewportPageBounds();
    for (const file of files) {
      const isImage = file.type?.startsWith("image/");
      if (isImage) {
        const assetId = "asset:image:" + (crypto.randomUUID?.() || Math.random().toString(36).slice(2));
        const reader = new FileReader();
        reader.onload = (ev) => {
          const dataUrl = ev.target.result;
          const img = new Image();
          img.onload = () => {
            const MAX = 400;
            let w = img.naturalWidth, h = img.naturalHeight;
            if (w > MAX || h > MAX) {
              const ratio = Math.min(MAX / w, MAX / h);
              w = Math.round(w * ratio);
              h = Math.round(h * ratio);
            }
            const ed2 = editorRef.current;
            if (!ed2) return;
            ed2.createAssets([{
              id: assetId, typeName: "asset", type: "image",
              props: { w, h, name: file.name, src: dataUrl, mimeType: file.type, isAnimated: false },
              meta: {},
            }]);
            ed2.createShape({
              type: "image",
              x: vp.midX - w / 2, y: vp.midY - h / 2,
              props: { w, h, assetId, playing: true, url: "", crop: null, flipX: false, flipY: false },
            });
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      } else {
        const assetId = "asset:file:" + (crypto.randomUUID?.() || Math.random().toString(36).slice(2));
        ed.createAssets([{
          id: assetId, typeName: "asset", type: "file",
          props: { name: file.name, size: file.size, mimeType: file.type || null, src: null },
          meta: {},
        }]);
        ed.createShape({
          type: "file",
          x: vp.midX - 100, y: vp.midY - 100,
          props: { w: 200, h: 200, assetId },
        });
      }
    }
  };

  const topTools = [
    { id:"select",    Icon:MousePointer2, col:T.select },
    { id:"hand",      Icon:Hand,          col:T.hand },
    { id:"draw",      Icon:Pen,           col:T.draw },
    { id:"highlight", Icon:Highlighter,   col:T.highlight },
    { id:"laser",     Icon:"tool-laser",  col:T.laser },
    { id:"eraser",    Icon:Eraser,        col:T.eraser },
    { id:"line",      Icon:Minus,         col:T.line },
    { id:"arrow",     Icon:ArrowUpRight,  col:T.arrow },
    { id:"text",      Icon:Type,          col:T.text },
    { id:"note",      Icon:StickyNote,    col:T.note },
    { id:"code",      Icon:Code2,         col:T.code },
    { id:"upload",    Icon:Upload,        col:T.upload },
    { id:"frame",     Icon:Frame,         col:T.frame },
    { id:"table",     Icon:Grid3x3,       col:T.table },
    { id:"shapes",    Icon:Shapes,        col:T.geo },
  ];

  const handleToolClick = (id) => {
    const ed = editorRef.current;
    if (!ed) return;
    if (id === "shapes") {
      setLastActionId(null);
      if (!showMore && shapesBtnRef.current) {
        const rect = shapesBtnRef.current.getBoundingClientRect();
        setPopupPos({ top: rect.bottom + 4, left: rect.left + rect.width / 2 });
      }
      setShowMore(p => !p);
      return;
    }
    if (["code", "upload", "table"].includes(id)) {
      setLastActionId(id);
      if (id === "code") {
        const vp = ed.getViewportPageBounds();
        const shapeId = createShapeId("code-block");
        ed.createShape({ id: shapeId, type: "code-block", x: vp.midX - 210, y: vp.midY - 160 });
        ed.setCurrentTool("select");
        ed.setEditingShape(shapeId);
      } else if (id === "upload") {
        fileInputRef.current?.click();
      } else if (id === "table") {
        const vp = ed.getViewportPageBounds();
        ed.createShape({ id: createShapeId(), type: "table", x: vp.midX - 180, y: vp.midY - 80 });
      }
      return;
    }
    setLastActionId(null);
    ed.setCurrentTool(id);
  };

  const isActive = (id) => {
    if (id === "shapes") return currentToolId === "geo" || showMore;
    if (["code","upload","table"].includes(id)) return lastActionId === id;
    return currentToolId === id;
  };

  return (
    <>
      <div className="flex items-center justify-center gap-0.5 flex-1 min-w-0 overflow-x-auto px-1">
        {topTools.map(t => {
          if (t.id === "shapes") {
            return (
              <div ref={shapesBtnRef} className="relative" key="shapes">
                <TopToolBtn id={t.id} Icon={t.Icon} col={t.col} onClick={() => handleToolClick(t.id)} active={isActive(t.id)} />
              </div>
            );
          }
          return <TopToolBtn key={t.id} id={t.id} Icon={t.Icon} col={t.col} onClick={() => handleToolClick(t.id)} active={isActive(t.id)} />;
        })}
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleMediaUpload} multiple />
      </div>
      {showMore && (
        <>
          <div className="fixed inset-0 z-1002" onClick={() => setShowMore(false)} />
          {createPortal(
            <div className="fixed z-1003 rounded-2xl p-2 grid grid-cols-5 min-w-43.75"
              style={{
                top: popupPos.top,
                left: popupPos.left,
                transform: 'translateX(-50%)',
                background:"var(--ax-surface)", border:"1px solid var(--ax-border)", boxShadow:"0 12px 40px rgba(0,0,0,0.5)"
              }}>
              <div className="col-span-5 text-[10px] font-semibold text-text-tertiary uppercase tracking-widest px-1 pb-1.5 border-b border-border/60 mb-1">Shapes</div>
              {geoShapes.map(id => (
                <button key={id} onClick={() => setGeoTool(id)}
                  className="w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-150"
                  style={{ color:"var(--ax-text-tertiary)" }}
                  onMouseEnter={e => { e.currentTarget.style.background=T.geo.bg; e.currentTarget.style.color=T.geo.text; e.currentTarget.style.borderColor=T.geo.border; }}
                  onMouseLeave={e => { e.currentTarget.style.background="transparent"; e.currentTarget.style.color="var(--ax-text-tertiary)"; }}>
                  {geoIcons[id]}
                </button>
              ))}
            </div>,
            document.body
          )}
        </>
      )}
    </>
  );
});

function TopToolBtn({ id, Icon, col, onClick, active }) {
  const icon = typeof Icon === "string"
    ? <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="2"/><path d="M12 14v4m0-8V6m4 6h4M4 12h4M18.36 5.64l-2.83 2.83M8.47 15.53l-2.83 2.83M5.64 5.64l2.83 2.83M15.53 15.53l2.83 2.83"/></svg>
    : null;
  return (
    <button type="button" onClick={onClick}
      className="relative flex items-center justify-center rounded-xl transition-all duration-200 w-8 h-8"
      style={active
        ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
        : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
      onMouseEnter={e => { if (!active) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
      onMouseLeave={e => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
      {typeof Icon === "string" ? icon : <Icon className="w-4 h-4" />}
      {active && <span className="absolute bottom-0.75 left-1/2 -translate-x-1/2 w-1.25 h-1.25 rounded-full" style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />}
    </button>
  );
}

// ── Slide Content (Tldraw + title overlay) ──
const SlideContent = memo(function SlideContent({ slide, onEditorReady, socket, boardId }) {
  const [slideEditor, setSlideEditor] = useState(null);

  // Create or get the records Y.Map for this slide (with migration from old "drawing" format)
  const recordsKey = slide?.get("records");
  const yRecords = useMemo(() => {
    if (!slide) return null;
    const existing = slide.get("records");
    if (existing) return existing;
    const oldDrawing = slide.get("drawing");
    if (oldDrawing) {
      try {
        const snap = JSON.parse(oldDrawing);
        const store = snap?.document?.store;
        if (store) {
          const recs = new Y.Map();
          let hasAny = false;
          for (const [id, record] of Object.entries(store)) {
            if (!id.startsWith("instance_presence:") && !id.startsWith("page:")) {
              recs.set(id, JSON.stringify(record));
              hasAny = true;
            }
          }
          if (hasAny) slide.set("records", recs);
        }
      } catch (e) { /* ignore migration errors */ }
    }
    if (!slide.get("records")) {
      slide.set("records", new Y.Map());
    }
    return slide.get("records");
  }, [slide, recordsKey]);

  // Expose records Y.Map for custom shape components (table, file, etc.)
  useEffect(() => {
    window.__activeRecordsMap = yRecords;
    return () => { if (window.__activeRecordsMap === yRecords) window.__activeRecordsMap = null; };
  }, [yRecords]);

  // Bind Tldraw store to Y.Map for real-time per-stroke sync
  useYjsTldrawBinding(slideEditor, yRecords);

  const handleMount = useCallback((editor) => {
    onEditorReady?.(editor);
    setSlideEditor(editor);

    // Lock camera — fixed canvas, no scroll/pan/zoom
    editor.setCameraOptions({ isLocked: true, wheelEnabled: false });
    editor.setCamera({ x: 0, y: 0, z: 1 });

    // Force light theme — slides always white
    editor.user.updateUserPreferences({ colorScheme: "light" });

    const container = editor.getContainer();

    // ── Cursor move emission ──
    let lastCursorEmit = 0;
    const handlePointerMove = (e) => {
      if (!socket?.connected) return;
      const now = Date.now();
      if (now - lastCursorEmit < 66) return;
      lastCursorEmit = now;
      const page = editor.screenToPage({ x: e.clientX, y: e.clientY });
      socket.emit("cursor-move", { boardId, x: page.x, y: page.y, pageId: slide.get("_id") });
    };
    container.addEventListener("pointermove", handlePointerMove);

    return () => {
      container.removeEventListener("pointermove", handlePointerMove);
    };
  }, [slide, onEditorReady, socket, boardId]);

  const slideComponents = useMemo(() => ({
    StylePanel: null,
    RichTextToolbar: CustomRichTextToolbar,
    MainMenu: null,
    PageMenu: null,
    ZoomMenu: null,
    NavigationPanel: null,
    HelperButtons: null,
    Toolbar: null,
    MenuPanel: null,
  }), []);

  const slideShapeUtils = useMemo(() => [FileShapeUtil, CodeBlockShapeUtil, TableShapeUtil], []);
  const slideAssetUtils = useMemo(() => [FileAssetUtil], []);
  const slideOptions = useMemo(() => ({
    text: { tipTapConfig: { extensions: [...tipTapDefaultExtensions, TaskList, TaskItem.configure({ nested: true })] } }
  }), []);

  return (
    <div className="flex-1 flex flex-col relative" style={{ minHeight: 0 }}>
      <Tldraw onMount={handleMount} components={slideComponents} shapeUtils={slideShapeUtils} assetUtils={slideAssetUtils} className="tl-embedded" options={slideOptions} licenseKey="tldraw-2026-08-11/WyJfaGNvUF9rayIsWyIqIl0sMTYsIjIwMjYtMDgtMTEiXQ.Ex+QRwGptkMJDo1icDqmhZd8HJMg7uFxPTXNFUkrBg6+wWvNv0l3XjmH+ARIwHebXifjG2yvJDN4lxlD0y0tFQ">
        <MobileStylePanel />
      </Tldraw>
    </div>
  );
});

// ── Main Presentation View ──
function BoardPresentationView({ boardId, yjsDoc, currentUser, initialContent, saveRef, boardName, assistantRef, socket, connectedUsers, yjsProviderRef }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [version, setVersion] = useState(0);
  const currentSlideIdRef = useRef(null);
  const slideEditorRef = useRef(null);
  const [showMore, setShowMore] = useState(false);
  const [lastActionId, setLastActionId] = useState(null);
  const [slideEditor, setSlideEditor] = useState(null);
  const [slidesReady, setSlidesReady] = useState(false);
  const slidesReadyRef = useRef(false);
  const remoteCursorsRef = useRef({});

  // Expose a getSnapshot function for the AI assistant
  useEffect(() => {
    if (!assistantRef) return;
    assistantRef.current = {
      getSnapshot: () => {
        const editor = slideEditorRef.current;
        if (!editor) return undefined;
        const snap = getSnapshot(editor.store);
        delete snap.session;
        return {
          snapshot: snap,
          currentPageId: editor.getCurrentPageId()
        };
      }
    };
    return () => { assistantRef.current = null; };
  }, [assistantRef]);

  const hasPopulatedRef = useRef(false);

  useEffect(() => {
    if (!yjsDoc || hasPopulatedRef.current) return;
    const slidesArr = yjsDoc.getArray("slides");

    const populate = () => {
      if (slidesArr.length > 0) {
        hasPopulatedRef.current = true;
        if (!currentSlideIdRef.current) currentSlideIdRef.current = slidesArr.get(0)?.get("_id") || null;
        return;
      }
      if (hasPopulatedRef.current) return;
    };

    populate();

    const onUpdate = () => populate();
    yjsDoc.on("update", onUpdate);

    return () => {
      yjsDoc.off("update", onUpdate);
    };
  }, [yjsDoc]);

  // Wait for Yjs sync to populate slides, with timeout fallback
  useEffect(() => {
    if (!yjsDoc || slidesReadyRef.current) return;
    const s = yjsDoc.getArray("slides");
    if (s.length > 0) {
      slidesReadyRef.current = true;
      setSlidesReady(true);
      if (!currentSlideIdRef.current) currentSlideIdRef.current = s.get(0)?.get("_id") || null;
      return;
    }
    const observer = () => {
      if (s.length > 0 && !slidesReadyRef.current) {
        slidesReadyRef.current = true;
        setSlidesReady(true);
        if (!currentSlideIdRef.current) currentSlideIdRef.current = s.get(0)?.get("_id") || null;
      }
    };
    s.observe(observer);

    const doFallback = () => {
      if (!slidesReadyRef.current) {
        if (s.length === 0) {
          if (initialContent?.slides?.length > 0) {
            const yjsSlides = initialContent.slides.map((s) => {
              const slide = new Y.Map();
              slide.set("_id", s._id);
              slide.set("title", s.title ?? "");
              slide.set("body", s.body ?? "");
                if (s.drawing) {
                  try {
                    const snap = JSON.parse(s.drawing);
                    const store = snap?.document?.store;
                    if (store) {
                      const recs = new Y.Map();
                      let hasRecords = false;
                      for (const [id, record] of Object.entries(store)) {
                        if (!id.startsWith("instance_presence:") && !id.startsWith("page:")) {
                          recs.set(id, JSON.stringify(record));
                          hasRecords = true;
                        }
                      }
                      slide.set("records", hasRecords ? recs : new Y.Map());
                    } else {
                      slide.set("records", new Y.Map());
                    }
                  } catch {
                    slide.set("records", new Y.Map());
                  }
                } else {
                  slide.set("records", new Y.Map());
                }
              return slide;
            });
            s.push(yjsSlides);
            if (initialContent.currentSlide != null) {
              setCurrentSlide(initialContent.currentSlide);
              currentSlideIdRef.current = yjsSlides[initialContent.currentSlide]?.get("_id") || null;
            } else {
              currentSlideIdRef.current = yjsSlides[0]?.get("_id") || null;
            }
          } else {
            const slide = new Y.Map();
            slide.set("_id", genId());
            slide.set("title", "");
            slide.set("body", "");
            slide.set("records", new Y.Map());
            s.push([slide]);
            currentSlideIdRef.current = slide.get("_id");
          }
        } else if (!currentSlideIdRef.current) {
          currentSlideIdRef.current = s.get(0)?.get("_id") || null;
        }
        slidesReadyRef.current = true;
        setSlidesReady(true);
      }
    };

    const provider = yjsProviderRef?.current;
    if (provider) {
      provider._onSyncComplete = doFallback;
      if (provider._syncCompleted) {
        doFallback();
      }
    }

    const timer = setTimeout(doFallback, 10000);
    return () => {
      s.unobserve(observer);
      if (provider && provider._onSyncComplete === doFallback) {
        provider._onSyncComplete = null;
      }
      clearTimeout(timer);
    };
  }, [yjsDoc, initialContent]);

  const [slidesObsVersion, setSlidesObsVersion] = useState(0);

  const slides = useMemo(() => {
    return yjsDoc ? yjsDoc.getArray("slides") : null;
  }, [yjsDoc, slidesObsVersion]);

  useEffect(() => {
    if (!yjsDoc) return;
    const arr = yjsDoc.getArray("slides");
    const obs = () => setSlidesObsVersion(v => v + 1);
    arr.observe(obs);
    return () => arr.unobserve(obs);
  }, [yjsDoc]);

  useEffect(() => {
    if (slides && slides.length > 0 && currentSlide >= slides.length) {
      setCurrentSlide(slides.length - 1);
    }
  }, [slides, currentSlide, slidesObsVersion]);

  const goToSlide = useCallback((newIndex) => {
    if (!slides || newIndex < 0 || newIndex >= slides.length || newIndex === currentSlide) return;
    currentSlideIdRef.current = slides.get(newIndex)?.get("_id") || null;
    setCurrentSlide(newIndex);
  }, [slides, currentSlide]);

  const addSlide = useCallback(() => {
    if (!slides) return;
    const slide = new Y.Map();
    slide.set("_id", genId());
    slide.set("title", "");
    slide.set("body", "");
    slide.set("records", new Y.Map());
    slides.insert(currentSlide + 1, [slide]);
    currentSlideIdRef.current = slide.get("_id");
    setCurrentSlide(currentSlide + 1);
  }, [slides, currentSlide]);

  const deleteSlide = useCallback(() => {
    if (!slides || slides.length === 0) return;

    const deletedIndex = currentSlide;

    // ── Case 1: Single slide → clear content ──
    if (slides.length === 1) {
      const slide = slides.get(0);
      slide.set("_id", genId());
      slide.set("title", "");
      slide.set("body", "");
      const records = slide.get("records");
      if (records) records.clear();
      currentSlideIdRef.current = slide.get("_id");
      setVersion(v => v + 1);
      return;
    }

    slides.delete(deletedIndex, 1);

    const nextIndex = deletedIndex === 0 ? 0 : deletedIndex - 1;
    currentSlideIdRef.current = slides.get(nextIndex)?.get("_id") || null;
    setCurrentSlide(nextIndex);
    setVersion(v => v + 1);
  }, [slides, currentSlide]);

  const performSave = useCallback(async () => {
    if (!slides) { alert("performSave[pres]: slides is null"); return; }
    alert("performSave[pres]: slides.length=" + slides.length);
    const data = [];
    for (let i = 0; i < slides.length; i++) {
      const s = slides.get(i);
      const records = s.get("records");
      alert("slide " + i + ": records=" + (records ? records.size : "null") + " drawing=" + (s.get("drawing") ? "exists" : "none"));
      let drawing = "";
      if (records && records.size > 0) {
        const store = {};
        for (const [key, value] of records) {
          try { store[key] = JSON.parse(value); } catch {}
        }
        drawing = JSON.stringify({ document: { store }, session: {} });
      } else if (s.get("drawing")) {
        drawing = s.get("drawing");
      }
      data.push({ _id: s.get("_id"), title: s.get("title"), body: "", drawing });
    }
    alert("saving " + data.length + " slides");
    await saveBoardContent(boardId, { slides: data, currentSlide });
    alert("save succeeded!");
  }, [slides, boardId, currentSlide]);

  useEffect(() => {
    if (saveRef) saveRef.current = performSave;
    return () => { if (saveRef) saveRef.current = null; };
  }, [performSave, saveRef]);

  // Wire up code-block editor persistence (CodeMirror dispatches via window.__codeEditorUpdate)
  useEffect(() => {
    const editor = slideEditor;
    if (!editor) return;
    const handler = ({ shapeId, code, language }) => {
      try {
        editor.updateShape({ id: shapeId, type: "code-block", props: { code, language } });
      } catch (e) { console.error(e); }
    };
    window.__codeEditorUpdate = handler;
    return () => { if (window.__codeEditorUpdate === handler) delete window.__codeEditorUpdate; };
  }, [slideEditor]);

  // ── PDF Download ──
  const editorReadyResolveRef = useRef(null);

  const captureToBlob = async (editor) => {
    editor.setCamera({ x: 0, y: 0, z: 1 }, { immediate: true });
    const pageBounds = editor.getViewportPageBounds();
    const sw = pageBounds.w || 928;
    const sh = pageBounds.h || 680;
    const shapeIds = [...editor.getCurrentPageShapeIds()];
    if (shapeIds.length === 0) {
      const c = document.createElement("canvas");
      c.width = sw * 2;
      c.height = sh * 2;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
      return new Promise((resolve) => c.toBlob((b) => resolve({ blob: b, width: sw, height: sh }), "image/png"));
    }
    return editor.toImage(shapeIds, {
      format: "png", background: true,
      bounds: pageBounds,
    });
  };

  const captureToPDF = async (editor, pdf, isFirstPage) => {
    const el = editor.getContainer();
    const sw = el.offsetWidth || 928;
    const sh = el.offsetHeight || 680;
    const { blob } = await captureToBlob(editor);
    const url = URL.createObjectURL(blob);
    if (isFirstPage) {
      pdf = new jsPDF({
        orientation: sw > sh ? "landscape" : "portrait",
        unit: "px",
        format: [sw, sh],
      });
    } else {
      pdf.addPage([sw, sh]);
    }
    pdf.addImage(url, "PNG", 0, 0, sw, sh);
    URL.revokeObjectURL(url);
    return pdf;
  };

  const downloadPDF = useCallback(async () => {
    if (!slides || slides.length === 0 || !slideEditorRef.current) {
      console.warn("Cannot export: no slides or editor");
      return;
    }
    const totalSlides = slides.length;
    const originalIndex = currentSlide;
    let pdf = null;
    let isFirstPage = true;

    for (let i = 0; i < totalSlides; i++) {
      const editor = await new Promise((resolve) => {
        editorReadyResolveRef.current = resolve;
        setCurrentSlide(i);
      });
      // Wait for shapes to load and render
      await new Promise((r) => setTimeout(r, 500));

      pdf = await captureToPDF(editor, pdf, isFirstPage);
      isFirstPage = false;
    }

    // Restore original slide and save PDF
    setCurrentSlide(originalIndex);
    try { pdf.save((boardName || "presentation") + ".pdf"); } catch (e) { console.error("PDF save error", e); }
  }, [slides, currentSlide]);

  // ── Socket cursor-moved listener ──
  useEffect(() => {
    if (!socket) return;
    const handler = ({ userId, x, y, username, color, pageId }) => {
      if (!pageId) return;
      if (!remoteCursorsRef.current[pageId]) remoteCursorsRef.current[pageId] = {};
      remoteCursorsRef.current[pageId][userId] = { x, y, username, color };

      if (pageId !== currentSlideIdRef.current) return;

      const editor = slideEditorRef.current;
      if (!editor) return;
      const presenceId = `instance_presence:${userId}`;
      try {
        editor.store.put([{
          id: presenceId, typeName: "instance_presence", userId, userName: username,
          lastActivityTimestamp: Date.now(), color, camera: null, selectedShapeIds: [],
          currentPageId: editor.getCurrentPageId(), brush: null, scribbles: [],
          screenBounds: null, followingUserId: null,
          cursor: { rotation: 0, type: "default", x, y }, chatMessage: "", meta: {}
        }]);
      } catch {}
    };
    socket.on("cursor-moved", handler);
    return () => { socket.off("cursor-moved", handler); };
  }, [socket]);

  // ── Re-apply remote cursors when slide changes ──
  useEffect(() => {
    const editor = slideEditorRef.current;
    if (!editor) return;
    const currentId = currentSlideIdRef.current;
    const pageCursors = currentId ? remoteCursorsRef.current[currentId] : null;
    if (!pageCursors) return;
    for (const [userId, data] of Object.entries(pageCursors)) {
      const presenceId = `instance_presence:${userId}`;
      try {
        editor.store.put([{
          id: presenceId, typeName: "instance_presence", userId, userName: data.username,
          lastActivityTimestamp: Date.now(), color: data.color, camera: null, selectedShapeIds: [],
          currentPageId: editor.getCurrentPageId(), brush: null, scribbles: [],
          screenBounds: null, followingUserId: null,
          cursor: { rotation: 0, type: "default", x: data.x, y: data.y }, chatMessage: "", meta: {}
        }]);
      } catch {}
    }
  }, [currentSlide, slideEditor]);

  // Stable onEditorReady (only uses refs + setState, never changes)
  const handleEditorReady = useCallback((editor) => {
    setSlideEditor(editor);
    slideEditorRef.current = editor;
    if (editorReadyResolveRef.current) {
      editorReadyResolveRef.current(editor);
      editorReadyResolveRef.current = null;
    }
  }, []);

  const slideData = slides && slides.length > 0 ? slides.get(currentSlide) : null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-stretch gap-1 px-2 py-0.5 border-b border-(--ax-border) bg-(--ax-bg) shrink-0">
        {/* LEFT: add/delete */}
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={addSlide} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-(--ax-surface-hover) text-(--ax-text-tertiary)">
            <Plus className="w-4 h-4" />
          </button>
<button onClick={deleteSlide} disabled={!slides}
  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-(--ax-surface-hover) text-(--ax-text-tertiary) disabled:opacity-30">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        
        {/* CENTER: 15 tools */}
        <SlideTopToolbar
          editor={slideEditor}
          showMore={showMore}
          setShowMore={setShowMore}
          lastActionId={lastActionId}
          setLastActionId={setLastActionId}
        />
        
        {/* RIGHT: slide count + download */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-wider whitespace-nowrap">
            {slides ? `${currentSlide + 1} / ${slides.length}` : "0 slides"}
          </span>
          <button onClick={downloadPDF} disabled={!slides || slides.length === 0}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-(--ax-surface-hover) text-(--ax-text-tertiary) disabled:opacity-30">
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-1 overflow-hidden">
        {!slidesReady ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-spin h-8 w-8 border-4 border-(--ax-primary-500) border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="flex items-end gap-4 w-full max-w-5xl flex-1 min-h-0 overflow-hidden">
            <button
              onClick={() => goToSlide(currentSlide - 1)}
              disabled={currentSlide === 0}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-(--ax-surface-hover) text-(--ax-text-tertiary) disabled:opacity-30 shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 self-center shadow-2xl bg-white overflow-hidden flex flex-col"
              style={{ aspectRatio:"16/9", borderColor:"var(--ax-border)", borderWidth:1 }}>
              {slideData ? (
                <SlideContent
                  key={slideData.get("_id")}
                  slide={slideData}
                  onEditorReady={handleEditorReady}
                  socket={socket}
                  boardId={boardId}
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-text-tertiary text-sm">
                  {"No slides. Click + to add one."}
                </div>
              )}
            </div>

            <button
              onClick={() => goToSlide(currentSlide + 1)}
              disabled={!slides || currentSlide >= slides.length - 1}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-(--ax-surface-hover) text-(--ax-text-tertiary) disabled:opacity-30 shrink-0"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 px-4 py-1 border-t border-(--ax-border) overflow-x-auto shrink-0 bg-(--ax-bg)">
        {slides && Array.from({ length: slides.length }, (_, i) => (
          <button
            key={slides.get(i)?.get("_id") || i}
            onClick={() => goToSlide(i)}
            className={`shrink-0 w-16 h-10 rounded-lg border-2 transition-all ${
              i === currentSlide
                ? "border-(--ax-primary-500) shadow-md"
                : "border-(--ax-border) opacity-60 hover:opacity-100"
            } bg-surface flex items-center justify-center text-[10px] font-bold text-text-secondary`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <style>{`
        .tl-embedded { width:100% !important; height:100% !important; position:absolute !important; top:0; left:0; }
        .tl-embedded .tl-container { border-radius:0 !important; }
        .tlui-slider__track::after { background-color:#808080 !important; opacity:0.3; }
        .tlui-slider__range { background-color:var(--tl-color-selected) !important; }
        .tlui-slider__thumb { box-shadow:inset 0px 0px 0px 2px white !important; }
        .tlui-slider__thumb:active { box-shadow:inset 0px 0px 0px 2px white, var(--tl-shadow-1) !important; }
      `}</style>
    </div>
  );
}

export default memo(BoardPresentationView);
