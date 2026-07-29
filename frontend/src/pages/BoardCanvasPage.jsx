import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import {
  Tldraw, getSnapshot, loadSnapshot, useEditor, useValue,
  TldrawUiContextualToolbar, TldrawUiIcon, Box, tipTapDefaultExtensions,
  DefaultActionsMenu, TldrawUiMenuActionItem, TldrawUiMenuGroup,
  DefaultStylePanelContent, StylePanelContextProvider, useRelevantStyles,
  useUnlockedSelectedShapesCount,
  ToggleTransparentBgMenuItem, TldrawUiButton, TldrawUiButtonIcon,
  TldrawUiMenuContextProvider, useMenuIsOpen, useDirection,
  TldrawUiDropdownMenuSub, TldrawUiDropdownMenuSubTrigger, TldrawUiDropdownMenuSubContent,
  TldrawUiMenuCheckboxItem, useUiEvents, useTranslation,
  DefaultZoomMenu, DefaultNavigationPanel,
} from "@tldraw/tldraw";
import { DropdownMenu } from "radix-ui";
import { useContainer, createShapeId } from "@tldraw/editor";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { getBoardById, saveBoardState, updateBoardName } from "../lib/boardApi.js";
import { getChatById } from "../lib/api.js";
import { FileAssetUtil } from "../canvas/fileAssetUtil.js";
import { FileShapeUtil } from "../canvas/fileShapeUtil.jsx";
import { CodeBlockShapeUtil } from "../canvas/codeBlockShapeUtil.jsx";
import { TableShapeUtil } from "../canvas/tableShapeUtil.jsx";
import {
  ChevronLeft, Save, Pencil, Check, X, LayoutTemplate,
  Wifi, WifiOff, Bold, Italic, Underline, Strikethrough,
  List, ListOrdered, CheckSquare, Code, Link as LinkIcon,
  MousePointer2, Hand, Pen, Highlighter, Eraser, Minus,
  ArrowUpRight, Type, StickyNote, Upload, Frame, Shapes, Code2, Palette, Grid3x3,
  MessageSquare, Megaphone, Send, ChevronRight, Users, Bell, Music, Bot,
  FolderOpen, ListTodo,
} from "lucide-react";
import { MusicPanel } from "../components/MusicPanel.jsx";
import { AiAssistantPanel } from "../components/AiAssistantPanel.jsx";
import { SharedResourcesPanel } from "../components/SharedResourcesPanel.jsx";
import { SprintPlannerPanel } from "../components/SprintPlannerPanel.jsx";
import { useGetUser } from "../hooks/useGetUser.js";
import BoardDocumentView from "../components/BoardDocumentView.jsx";
import BoardPresentationView from "../components/BoardPresentationView.jsx";
import * as Y from "yjs";
import { YjsProvider } from "../extensions/yjs-provider.js";
import useYjsTldrawBinding from "../hooks/useYjsTldrawBinding.js";
import { getSocketToken } from "../hooks/useSocket.js";
import { T, CustomRichTextToolbar } from "../components/RichTextToolbar.jsx";
import "@tldraw/tldraw/tldraw.css";

// ─── Active Members ───────────────────────────────────────────────────────────
const ActiveMembers = ({ members }) => (
  <div className="flex items-center gap-1">
    {members.slice(0, 5).map((member, i) => (
      <div
        key={member.userId}
        className="relative w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-border transition-transform hover:scale-110"
        style={{
          backgroundColor: member.color,
          marginLeft: i > 0 ? "-6px" : "0",
          boxShadow: `0 0 8px ${member.color}60`,
          zIndex: 5 - i,
        }}
        title={member.username}
      >
        {member.username?.charAt(0)?.toUpperCase() || "?"}
        <span
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-border"
          style={{ boxShadow: "0 0 6px color-mix(in oklab, var(--ax-success-400), transparent 20%)" }}
        />
      </div>
    ))}
    {members.length > 5 && (
      <div className="w-7 h-7 rounded-full bg-surface-hover flex items-center justify-center text-[10px] font-bold text-[var(--ax-text-primary)] border-2 border-border ml-1">
        +{members.length - 5}
      </div>
    )}
    {members.length > 0 && (
      <span className="text-[11px] text-text-tertiary ml-2 font-medium">{members.length} online</span>
    )}
  </div>
);

// ─── Rich Text Toolbar ────────────────────────────────────────────────────────
// ─── Canvas Toolbar ───────────────────────────────────────────────────────────
const CanvasToolbar = function CanvasToolbar({ boardType }) {
  const editor = useEditor();
  const currentToolId = useValue("currentTool", () => editor.getCurrentToolId(), [editor]);
  const [showMore, setShowMore] = useState(false);
  const [lastActionId, setLastActionId] = useState(null);
  const [stylePanelOpen, setStylePanelOpen] = useState(false);
  const [tlCss, setTlCss] = useState('');
  const relevantStyles = useRelevantStyles();
  const fileInputRef = useRef(null);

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

  const handleMediaUpload = e => {
    const fileList = e.target.files;
    if (!fileList?.length) return;
    editor.putExternalContent({ type: "files", files: [...fileList] });
    e.target.value = "";
  };

  const mainTools = [
    { id: "select",    Icon: MousePointer2, label: "Select",    col: T.select    },
    { id: "hand",      Icon: Hand,          label: "Hand",      col: T.hand      },
    { id: "draw",      Icon: Pen,           label: "Draw",      col: T.draw      },
    { id: "highlight", Icon: Highlighter,   label: "Highlight", col: T.highlight },
    { id: "laser",     Icon: "tool-laser",  label: "Laser",     col: T.laser     },
    { id: "eraser",    Icon: Eraser,        label: "Eraser",    col: T.eraser    },
    { id: "line",      Icon: Minus,         label: "Line",      col: T.line      },
    { id: "arrow",     Icon: ArrowUpRight,  label: "Arrow",     col: T.arrow     },
    { id: "text",      Icon: Type,          label: "Text",      col: T.text      },
    { id: "note",      Icon: StickyNote,    label: "Notes",     col: T.note      },
  ];

  const extraTools = [
    { id: "code",   Icon: Code2,   label: "Code",   col: T.code   },
    { id: "upload", Icon: Upload,  label: "Upload",  col: T.upload },
    { id: "frame",  Icon: Frame,   label: "Frame",  col: T.frame  },
    { id: "table",  Icon: Grid3x3, label: "Table",  col: T.table  },
    { id: "shapes", Icon: Shapes,  label: "Shapes",  col: T.geo    },
  ];

  const allTools = [
    mainTools[0], mainTools[1], mainTools[2],  // select, hand, draw
    mainTools[3], mainTools[4], mainTools[5],  // highlight, laser, eraser
    mainTools[6], mainTools[7], mainTools[8],  // line, arrow, text
    mainTools[9], extraTools[0], extraTools[1], // note, code, upload
    extraTools[2], extraTools[3], extraTools[4], // frame, table, shapes
  ];

  const geoShapes = [
    "rectangle","ellipse","diamond","cloud","triangle","trapezoid",
    "rhombus","oval","pentagon","hexagon","octagon","star","heart",
    "arrow-right","arrow-left","arrow-up","arrow-down","x-box","check-box",
  ];

  const setGeoTool = geoId => {
    const styles = editor.getInstanceState().stylesForNextShape;
    editor.updateInstanceState({ stylesForNextShape: { ...styles, "tldraw:geo": geoId } });
    editor.setCurrentTool("geo");
    setShowMore(false);
  };

  const isNonCanvas = boardType && boardType !== "canvas";

  // ── Tool button renderer ──
  const ToolBtn = ({ id, Icon, col, onClick, isActive }) => (
    <button type="button" onClick={onClick}
      className={`relative flex items-center justify-center rounded-xl transition-all duration-200 w-9 h-9`}
      style={isActive
        ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
        : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
      onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
      onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
      {typeof Icon === "string"
        ? <TldrawUiIcon icon={Icon} small />
        : <Icon className="w-4 h-4" />}
      {isActive && (
        <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
          style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
      )}
    </button>
  );

  // ── Shapes popup ──
  const shapesPopup = showMore && createPortal(
    <>
      <div className="fixed inset-0 z-[1002]" onClick={() => setShowMore(false)} />
      <div className="fixed z-[1003] rounded-2xl p-2 grid grid-cols-5 min-w-[175px] shapes-pop"
        style={{
          left: isNonCanvas ? 'auto' : '75%',
          right: isNonCanvas ? 'calc(1rem + 120px)' : 'auto',
          bottom: isNonCanvas ? 'calc(1rem + 60px)' : 'calc(1rem + 55px)',
          transform: isNonCanvas ? 'none' : 'translateX(-50%)',
          background: "var(--ax-surface)",
          border: "1px solid var(--ax-border)",
          boxShadow: "0 12px 40px rgba(0,0,0,0.5)"
        }}>
        <div className="col-span-5 text-[10px] font-semibold text-text-tertiary uppercase tracking-widest px-1 pb-1.5 border-b border-border/60 mb-1">
          Shapes
        </div>
        {geoShapes.map(id => (
          <button key={id} onClick={() => { setLastActionId(null); setGeoTool(id); }}
            className="w-7 h-7 flex items-center justify-center rounded-xl transition-all duration-150"
            style={{ background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
            onMouseEnter={e => { e.currentTarget.style.background = T.geo.bg; e.currentTarget.style.color = T.geo.text; e.currentTarget.style.borderColor = T.geo.border; }}
            onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; }}>
            <TldrawUiIcon icon={`geo-${id}`} small />
          </button>
        ))}
      </div>
    </>,
    document.body
  );

  if (isNonCanvas) {
    // ── DOCUMENT / PRESENTATION: 5×3 grid at bottom-right ──
    return (
      <>
        <style>{`
          @keyframes tbSlideUp {
            from { opacity:0; transform:translateY(14px); }
            to   { opacity:1; transform:translateY(0); }
          }
          @keyframes shapesPop {
            from { opacity:0; transform:translateY(6px) scale(0.96); }
            to   { opacity:1; transform:translateY(0) scale(1); }
          }
          .tb-slide-up  { animation: tbSlideUp  0.4s cubic-bezier(0.16,1,0.3,1) both; }
          .shapes-pop   { animation: shapesPop  0.22s cubic-bezier(0.16,1,0.3,1) both; }
        `}</style>
        <div className="fixed bottom-20 right-2 z-[1002] grid grid-cols-3 gap-0.5 p-1 rounded-2xl tb-slide-up border"
          style={{ background:"var(--ax-surface)", borderColor:"var(--ax-border)" }}>
          {allTools.map(({ id, Icon, col }) => {
            if (id === "shapes") {
              return (
                <div className="relative" key="shapes">
                  <ToolBtn id="shapes" Icon={Shapes} col={T.geo}
                    isActive={currentToolId === "geo" || showMore}
                    onClick={() => { setLastActionId(null); setShowMore(p => !p); }} />
                  {shapesPopup}
                </div>
              );
            }
            if (id === "code") {
              return (
                <ToolBtn key="code" id="code" Icon={Code2} col={T.code}
                  isActive={lastActionId === "code"}
                  onClick={() => {
                    const vp = editor.getViewportPageBounds();
                    const shapeId = createShapeId("code-block");
                    editor.createShape({ id: shapeId, type: "code-block", x: vp.midX - 210, y: vp.midY - 160 });
                    editor.setCurrentTool("select");
                    editor.setEditingShape(shapeId);
                    setLastActionId("code");
                  }} />
              );
            }
            if (id === "upload") {
              return (
                <div key="upload" className="relative">
                  <ToolBtn id="upload" Icon={Upload} col={T.upload}
                    isActive={lastActionId === "upload"}
                    onClick={() => { fileInputRef.current?.click(); setLastActionId("upload"); }} />
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleMediaUpload} multiple />
                </div>
              );
            }
            if (id === "frame") {
              return (
                <ToolBtn key="frame" id="frame" Icon={Frame} col={T.frame}
                  isActive={currentToolId === "frame"}
                  onClick={() => { setLastActionId(null); editor.setCurrentTool("frame"); }} />
              );
            }
            if (id === "table") {
              return (
                <ToolBtn key="table" id="table" Icon={Grid3x3} col={T.table}
                  isActive={lastActionId === "table"}
                  onClick={() => {
                    const vp = editor.getViewportPageBounds();
                    editor.createShape({ id: createShapeId(), type: "table", x: vp.midX - 180, y: vp.midY - 80 });
                    setLastActionId("table");
                  }} />
              );
            }
            return (
              <ToolBtn key={id} id={id} Icon={Icon} col={col}
                isActive={currentToolId === id}
                onClick={() => { setLastActionId(null); editor.setCurrentTool(id); }} />
            );
          })}
        </div>
      </>
    );
  }

  // ── CANVAS: horizontal bar at bottom-center (existing) ──
  return (
    <>
      <style>{`
        @keyframes tbSlideUp {
          from { opacity:0; transform:translateX(-50%) translateY(14px); }
          to   { opacity:1; transform:translateX(-50%) translateY(0); }
        }
        @keyframes shapesPop {
          from { opacity:0; transform:translateX(-50%) translateY(6px) scale(0.96); }
          to   { opacity:1; transform:translateX(-50%) translateY(0) scale(1); }
        }
        .tb-slide-up  { animation: tbSlideUp  0.4s cubic-bezier(0.16,1,0.3,1) both; }
        .shapes-pop   { animation: shapesPop  0.22s cubic-bezier(0.16,1,0.3,1) both; }
      `}</style>

      <div className="fixed bottom-4 z-[1002] flex items-center gap-0.5 p-1.5 rounded-2xl tb-slide-up border overflow-x-auto max-w-[95vw] sm:max-w-none scrollbar-none"
        style={{ left:'50%', transform:'translateX(-50%)', background:"var(--ax-surface)", borderColor:"var(--ax-border)" }}>

        {mainTools.map(({ id, Icon, col }) => {
          const isActive = currentToolId === id;
          return (
            <button key={id} type="button"
              onClick={() => { setLastActionId(null); editor.setCurrentTool(id); }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
              style={isActive
                ? { background: col.bg, color: col.text, border: `1px solid ${col.border}`, boxShadow: `0 0 12px ${col.ring}35` }
                : { background: "transparent", color: "var(--ax-text-tertiary)", border: "1px solid transparent" }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
              {typeof Icon === "string"
                ? <TldrawUiIcon icon={Icon} small />
                : <Icon className="w-4 h-4" />}
              {isActive && (
                <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                  style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
              )}
            </button>
          );
        })}

        {/* Code block */}
        {(() => {
          const isActive = lastActionId === "code";
          const col = T.code;
          return (
            <button type="button" onClick={() => {
              const vp = editor.getViewportPageBounds();
              const shapeId = createShapeId("code-block");
              editor.createShape({ id: shapeId, type: "code-block", x: vp.midX - 210, y: vp.midY - 160 });
              editor.setCurrentTool("select");
              editor.setEditingShape(shapeId);
              setLastActionId("code");
            }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
              style={isActive
                ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
                : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
              <Code2 className="w-4 h-4" />
              {isActive && (
                <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                  style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
              )}
            </button>
          );
        })()}

        {/* Upload */}
        {(() => {
          const isActive = lastActionId === "upload";
          const col = T.upload;
          return (
            <button type="button" onClick={() => { fileInputRef.current?.click(); setLastActionId("upload"); }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
              style={isActive
                ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
                : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
              <Upload className="w-4 h-4" />
              {isActive && (
                <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                  style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
              )}
            </button>
          );
        })()}
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleMediaUpload} multiple />

        {/* Frame */}
        {(() => {
          const isActive = currentToolId === "frame";
          const col = T.frame;
          return (
            <button type="button" onClick={() => { setLastActionId(null); editor.setCurrentTool("frame"); }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
              style={isActive
                ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
                : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
              <Frame className="w-4 h-4" />
              {isActive && (
                <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                  style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
              )}
            </button>
          );
        })()}

        {/* Table */}
        {(() => {
          const isActive = lastActionId === "table";
          const col = T.table;
          return (
            <button type="button" onClick={() => {
              const vp = editor.getViewportPageBounds();
              editor.createShape({ id: createShapeId(), type: "table", x: vp.midX - 180, y: vp.midY - 80 });
              setLastActionId("table");
            }}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
              style={isActive
                ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
                : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
              <Grid3x3 className="w-4 h-4" />
              {isActive && (
                <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                  style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
              )}
            </button>
          );
        })()}

        {/* Shapes */}
        <div className="relative">
          {(() => {
            const isActive = currentToolId === "geo" || showMore;
            const col = T.geo;
            return (
              <button type="button" onClick={() => { setLastActionId(null); setShowMore(p => !p); }}
                className="relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200"
                style={isActive
                  ? { background:col.bg, color:col.text, border:`1px solid ${col.border}`, boxShadow:`0 0 12px ${col.ring}35` }
                  : { background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
                onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = col.bg.replace("0.15","0.08"); e.currentTarget.style.color = col.text; e.currentTarget.style.borderColor = col.border.replace("0.45","0.25"); } }}
                onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; } }}>
                <Shapes className="w-4 h-4" />
                {isActive && (
                  <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                    style={{ background: col.ring, boxShadow: `0 0 6px ${col.ring}` }} />
                )}
              </button>
            );
          })()}

          {showMore && (
            <>
              <div className="fixed inset-0 z-[1002]" onClick={() => setShowMore(false)} />
              {createPortal(
                <div className="fixed z-[1003] rounded-2xl p-2 grid grid-cols-5 min-w-[175px] shapes-pop"
                  style={{
                    left: '75%',
                    bottom: 'calc(1rem + 55px)',
                    transform: 'translateX(-50%)',
                    background: "var(--ax-surface)",
                    border: "1px solid var(--ax-border)",
                    boxShadow: "0 12px 40px rgba(0,0,0,0.5)"
                  }}>
                  <div className="col-span-5 text-[10px] font-semibold text-text-tertiary uppercase tracking-widest px-1 pb-1.5 border-b border-border/60 mb-1">
                    Shapes
                  </div>
                  {geoShapes.map(id => (
                    <button key={id} onClick={() => { setLastActionId(null); setGeoTool(id); }}
                      className="w-7 h-7 flex items-center justify-center rounded-xl transition-all duration-150"
                      style={{ background:"transparent", color:"var(--ax-text-tertiary)", border:"1px solid transparent" }}
                      onMouseEnter={e => { e.currentTarget.style.background = T.geo.bg; e.currentTarget.style.color = T.geo.text; e.currentTarget.style.borderColor = T.geo.border; }}
                      onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "transparent"; }}>
                      <TldrawUiIcon icon={`geo-${id}`} small />
                    </button>
                  ))}
                </div>,
                document.body
              )}
            </>
          )}
        </div>

        {/* Mobile palette button + popup — small screens only */}
        <div className="sm:hidden">
          {createPortal(
            <button onClick={() => setStylePanelOpen(p => !p)}
              className="sm:hidden fixed z-[1005] w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200 shadow-lg"
              style={{
                top: '64px',
                right: '12px',
                background: stylePanelOpen ? "var(--ax-surface-hover)" : "var(--ax-surface)",
                border: "1px solid var(--ax-border)",
                color: "var(--ax-text-tertiary)",
              }}>
              <Palette className="w-5 h-5" />
            </button>,
            document.body
          )}
          {stylePanelOpen && (
            <>
              <div className="fixed inset-0 z-[1004]" onClick={() => setStylePanelOpen(false)} />
              {createPortal(
                <div className="sp-mobile fixed z-[1006] rounded-2xl p-2 shapes-pop"
                  style={{
                    top: '70px',
                    right: '-20px',
                    maxHeight: 'calc(100vh - 140px)',
                    overflowY: 'auto',
                    width: '160px',
                    background: "var(--ax-bg-elevated)",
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
}`}</style>
                  <StylePanelContextProvider styles={relevantStyles}>
                    <DefaultStylePanelContent />
                  </StylePanelContextProvider>
                </div>,
                document.body
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

// ─── Main Menu ────────────────────────────────────────────────────────────────
const CustomColorSchemeMenu = () => {
  const editor = useEditor();
  const trackEvent = useUiEvents();
  const msg = useTranslation();
  const currentColorScheme = useValue("colorScheme",
    () => editor.user.getUserPreferences().colorScheme ?? (editor.user.getIsDarkMode() ? "dark" : "light"),
    [editor]
  );
  const schemes = [
    { colorScheme: "light", label: "theme.light" },
    { colorScheme: "dark", label: "theme.dark" },
  ];

  return (
    <TldrawUiDropdownMenuSub id="help-menu-color-scheme">
      <TldrawUiDropdownMenuSubTrigger id="help-menu-color-scheme-button" label={msg("menu.theme")} />
      <TldrawUiDropdownMenuSubContent id="help-menu-color-scheme-content" size="small">
        <TldrawUiMenuGroup id="theme">
          {schemes.map(({ colorScheme, label }) => (
            <TldrawUiMenuCheckboxItem
              key={colorScheme}
              id={`color-scheme-${colorScheme}`}
              label={label}
              checked={colorScheme === currentColorScheme}
              readonlyOk
              onSelect={() => {
                editor.user.updateUserPreferences({ colorScheme });
                trackEvent("color-scheme", { source: "menu", value: colorScheme });
              }}
            />
          ))}
        </TldrawUiMenuGroup>
      </TldrawUiDropdownMenuSubContent>
    </TldrawUiDropdownMenuSub>
  );
};

const CustomMainMenuContent = () => {
  const msg = useTranslation();

  return (
    <>
      <TldrawUiMenuGroup id="export">
        <TldrawUiDropdownMenuSub id="export-all-as">
          <TldrawUiDropdownMenuSubTrigger id="export-all-as-button" label={msg("context-menu.export-all-as")} />
          <TldrawUiDropdownMenuSubContent id="export-all-as-content" size="small">
            <TldrawUiMenuGroup id="export-all-as-group">
              <TldrawUiMenuActionItem actionId="export-all-as-svg" />
              <TldrawUiMenuActionItem actionId="export-all-as-png" />
            </TldrawUiMenuGroup>
            <TldrawUiMenuGroup id="export-all-as-bg">
              <ToggleTransparentBgMenuItem />
            </TldrawUiMenuGroup>
          </TldrawUiDropdownMenuSubContent>
        </TldrawUiDropdownMenuSub>
      </TldrawUiMenuGroup>
      <TldrawUiMenuGroup id="theme"><CustomColorSchemeMenu /></TldrawUiMenuGroup>
      <TldrawUiMenuGroup id="embed"><TldrawUiMenuActionItem actionId="insert-embed" /></TldrawUiMenuGroup>
    </>
  );
};

const CustomMainMenu = ({ children }) => {
  const container = useContainer();
  const [isOpen, onOpenChange] = useMenuIsOpen("main menu");
  const dir = useDirection();
  return (
    <DropdownMenu.Root dir={dir} open={isOpen} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenu.Trigger asChild dir={dir}>
        <TldrawUiButton type="icon" data-testid="main-menu.button">
          <TldrawUiButtonIcon icon="menu" small />
        </TldrawUiButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={container}>
        <DropdownMenu.Content className="tlui-menu" side="bottom" align="start" collisionPadding={4} sideOffset={6}>
          <TldrawUiMenuContextProvider type="menu" sourceId="main-menu">
            {children ?? <CustomMainMenuContent />}
          </TldrawUiMenuContextProvider>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

const CustomActionsMenuContent = () => {
  const editor = useEditor();
  const oneSelected = useUnlockedSelectedShapesCount(1);
  const isInSelectState = useValue("isInSelectState", () => editor.isIn("select"), [editor]);
  const enabled = oneSelected && isInSelectState;
  return (
    <>
      <TldrawUiMenuGroup id="reorder">
        <TldrawUiMenuActionItem actionId="send-to-back" disabled={!enabled} />
        <TldrawUiMenuActionItem actionId="send-backward" disabled={!enabled} />
        <TldrawUiMenuActionItem actionId="bring-forward" disabled={!enabled} />
        <TldrawUiMenuActionItem actionId="bring-to-front" disabled={!enabled} />
      </TldrawUiMenuGroup>
      <TldrawUiMenuGroup id="rotate">
        <TldrawUiMenuActionItem actionId="rotate-cw" disabled={!enabled} />
        <TldrawUiMenuActionItem actionId="rotate-ccw" disabled={!enabled} />
      </TldrawUiMenuGroup>
    </>
  );
};
const CustomActionsMenu = props => <DefaultActionsMenu {...props}><CustomActionsMenuContent /></DefaultActionsMenu>;

// ─── Discussion — @mention renderer ─────────────────────────────────────
const renderMentions = (content) => {
  if (!content) return null;
  const parts = content.split(/(@[\w.]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith("@")) {
      return <span key={i} className="text-primary-400 bg-primary-500/10 px-1 rounded text-[11px] font-medium">{part}</span>;
    }
    return <span key={i}>{part}</span>;
  });
};

// ── Countdown Alerts (isolated to prevent 1s interval from re-rendering parent) ──
const CountdownAlerts = ({ countdownAlerts, onDismiss, onActivate }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (countdownAlerts.length === 0) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [countdownAlerts.length]);

  if (countdownAlerts.length === 0) return null;

  return createPortal(
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[9998] flex flex-col items-center gap-2 pointer-events-none">
      {countdownAlerts.map(a => {
        const remaining = Math.max(0, Math.ceil(((a.removalExpiresAt || 0) - now) / 1000));
        return (
          <div key={a.id}
            onClick={() => onActivate?.(a.songId, a.id)}
            className="pointer-events-auto rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[260px] sm:min-w-[300px] max-w-sm animate-announce-in cursor-pointer hover:border-rose-500/40 transition-all duration-200"
            style={{
              background:"var(--ax-surface)",
              border:"1px solid color-mix(in oklab, var(--ax-danger-500), transparent 75%)",
              boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
            }}
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0" style={{ border:"1px solid color-mix(in oklab, var(--ax-danger-500), transparent 80%)" }}>
              <img src={a.thumbnail} alt="" className="w-full h-full object-cover"
                onError={e => { e.currentTarget.style.display = "none"; }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-rose-300 truncate flex items-center gap-2">
                <span>Song under removal timer</span>
                <span className="text-[10px] font-mono tabular-nums text-rose-400/80 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                  {remaining}s
                </span>
              </p>
              <p className="text-[11px] text-text-tertiary mt-0.5 truncate">{a.title}</p>
              <p className="text-[9px] text-rose-500/70 mt-0.5">Added by {a.addedBy}</p>
            </div>
            <button
              onClick={e => { e.stopPropagation(); onDismiss?.(a.id); }}
              className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
            >
              <X className="w-3 h-3 text-text-tertiary" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
};

// ─── Board Canvas Page ────────────────────────────────────────────────────────
export const BoardCanvasPage = () => {
  const { chatId, boardId } = useParams();
  const navigate = useNavigate();
  const { authUser } = useGetUser();
  const editorRef              = useRef(null);
  const socketRef              = useRef(null);
  const isApplyingRemoteRef    = useRef(false);
  const isCodeEditorUpdateRef  = useRef(false);
  const pointerMoveHandlerRef  = useRef(null);
  const savePresentationRef    = useRef(null);
  const saveDocumentRef        = useRef(null);
  const assistantRef           = useRef(null);
  const queryClient = useQueryClient();
  const [yjsDoc, setYjsDoc] = useState(null);
  const yjsDocRef         = useRef(null);
  const [editor, setEditor] = useState(null);
  const yjsProviderRef = useRef(null);
  const canvasReadyRef = useRef(false);
  const [canvasReady, setCanvasReady] = useState(false);

  const { data: chatDetails } = useQuery({
    queryKey: ["chatDetails", chatId],
    queryFn: () => getChatById(chatId),
    enabled: !!chatId,
  });

  const participants = useMemo(() => {
    return chatDetails?.data?.participants?.map(p => p.user).filter(Boolean) || [];
  }, [chatDetails]);

  const [boardName, setBoardName]       = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName]         = useState("");
  const [isSaving, setIsSaving]         = useState(false);
  const [connectedUsers, setConnectedUsers] = useState([]);
  const [isConnected, setIsConnected]   = useState(false);
  const [boardSocket, setBoardSocket]   = useState(null);
  const [socketToken, setSocketToken]   = useState(null);
  const currentUserId = useRef(null);
  const mongoUserIdRef = useRef(null);
  const dockOpenRef = useRef(true);

  const [dockOpen, setDockOpen] = useState(false);
  const [musicDockOpen, setMusicDockOpen] = useState(false);
  const [aiDockOpen, setAiDockOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [sprintOpen, setSprintOpen] = useState(false);
  useEffect(() => { dockOpenRef.current = dockOpen; }, [dockOpen]);
  useEffect(() => {
    if (!dockOpen) return;
    setUnreadCount(0);
    const targetId = firstUnreadIdRef.current;
    firstUnreadIdRef.current = null;
    setTimeout(() => {
      if (!messagesListRef.current) return;
      if (targetId) {
        const el = messagesListRef.current.querySelector(`[data-msg-id="${targetId}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight;
      } else {
        messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight;
      }
    }, 100);
  }, [dockOpen]);
  const [workspaceMessages, setWorkspaceMessages] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [announceInput, setAnnounceInput] = useState("");
  const [mentionNotifs, setMentionNotifs] = useState([]);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [messageInput, setMessageInput] = useState("");
  const [countdownAlerts, setCountdownAlerts] = useState([]);
  const [highlightSongId, setHighlightSongId] = useState(null);
  const [mentionPopup, setMentionPopup] = useState(null);
  const messageIdsRef = useRef(new Set());
  const messagesListRef = useRef(null);
  const firstUnreadIdRef = useRef(null);

  const { data: boardData, isLoading } = useQuery({
    queryKey: ["board", boardId],
    queryFn: () => getBoardById(boardId),
    enabled: !!boardId,
  });
  const board = boardData?.data?.board;

  useEffect(() => {
    if (board?.name) { setBoardName(board.name); setEditName(board.name); }
  }, [board?.name]);

  // ── Local Y.Doc (created eagerly, independent of socket) ──
  useEffect(() => {
    if (!boardId) return;
    if (yjsDocRef.current) return;
    const doc = new Y.Doc();
    yjsDocRef.current = doc;
    setYjsDoc(doc);
    return () => {
      if (!yjsProviderRef.current) {
        doc.destroy();
        yjsDocRef.current = null;
        setYjsDoc(null);
      }
    };
  }, [boardId]);

  // ── Socket token (fetched from server, stored in memory) ─────────────────────
  useEffect(() => {
    let cancelled = false;
    const check = () => {
      const t = getSocketToken();
      if (t && !cancelled) {
        try { const p = JSON.parse(atob(t.split(".")[1])); mongoUserIdRef.current = p._id; } catch (e) { console.error("Socket token parse error:", e); }
        setSocketToken(t);
      }
    };
    check();
    if (!socketToken) {
      const interval = setInterval(check, 400);
      return () => { cancelled = true; clearInterval(interval); };
    }
  }, []);

  // ── Socket ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!boardId || !socketToken) return;
    const socket = io(`${import.meta.env.VITE_BACKEND_URL}/board`, { auth: { token: socketToken }, transports: ["websocket"], withCredentials: true });
    socketRef.current = socket;
    setBoardSocket(socket);

    socket.on("connect",    () => {
      setIsConnected(true);
      socket.emit("join-board", { boardId });
      socket.emit("workspace:fetch", { boardId });
      if (!yjsProviderRef.current) {
        const provider = new YjsProvider(socket, boardId, yjsDocRef.current);
        yjsProviderRef.current = provider;
      } else {
        yjsProviderRef.current.setSocket(socket);
      }
    });
    socket.on("disconnect", () => setIsConnected(false));
    socket.on("connect_error", (err) => {
      console.error("Socket auth error:", err.message);
      setIsConnected(false);
    });

    socket.on("awareness-states",  ({ states }) => setConnectedUsers(states));
    socket.on("board-user-joined", ({ userId, username, color, awarenessState }) =>
      setConnectedUsers(prev => prev.some(u => u.userId === userId) ? prev : [...prev, awarenessState || { userId, username, color, cursor: null }]));
    socket.on("board-user-left",   ({ userId }) => setConnectedUsers(prev => prev.filter(u => u.userId !== userId)));

    // ── Discussion ──
    socket.on("workspace:messages", ({ messages }) => {
      messageIdsRef.current = new Set(messages.map(m => m._id));
      setWorkspaceMessages(messages);
    });

    socket.on("workspace:message", (msg) => {
      if (messageIdsRef.current.has(msg._id)) return;
      messageIdsRef.current.add(msg._id);
      setWorkspaceMessages(prev => [...prev, msg]);
      if (!dockOpenRef.current) {
        setUnreadCount(c => c + 1);
        if (!firstUnreadIdRef.current) firstUnreadIdRef.current = msg._id;
      } else {
        setTimeout(() => { if (messagesListRef.current) messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight; }, 50);
      }
    });

    socket.on("workspace:announcement", ({ sender, content }) => {
      const id = Date.now() + Math.random();
      setAnnouncements(prev => [...prev, { id, sender, content }]);
      setTimeout(() => setAnnouncements(prev => prev.filter(a => a.id !== id)), 30000);
    });

    socket.on("music:countdown", ({ songId, title, thumbnail, addedBy, removalExpiresAt }) => {
      setCountdownAlerts(prev => prev.some(a => a.songId === songId)
        ? prev
        : [...prev, { id: Date.now() + Math.random(), songId, title, thumbnail, addedBy, removalExpiresAt }]
      );
    });

    socket.on("music:countdown-cancelled", ({ songId }) => {
      setCountdownAlerts(prev => prev.filter(a => a.songId !== songId));
    });

    socket.on("workspace:mention", ({ from, content, boardId: mentionBoardId, toUserId, messageId }) => {
      if (mentionBoardId !== boardId || toUserId !== mongoUserIdRef.current) return;
      const id = Date.now() + Math.random();
      setMentionNotifs(prev => [...prev, { id, from, content, messageId }]);
      setTimeout(() => setMentionNotifs(prev => prev.filter(n => n.id !== id)), 10000);
    });

    socket.on("workspace:error", ({ message }) => {
      console.error("Workspace error:", message);
    });

    socket.on("cursor-moved", ({ userId, x, y, username, color }) => {
      const editor = editorRef.current;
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
    });

    socket.on("code-editor-update", ({ shapeId, code, language, userId: remoteUserId }) => {
      const ed = editorRef.current;
      if (!ed || isApplyingRemoteRef.current) return;
      if (remoteUserId === currentUserId.current) return;
      isApplyingRemoteRef.current = true;
      try {
        ed.updateShape({ id: shapeId, type: "code-block", props: { code, language } });
      } catch (e) { console.error(e); }
      isApplyingRemoteRef.current = false;
    });

    socket.on("board-renamed", ({ name }) => {
      setBoardName(name);
      setEditName(name);
    });

    socket.on("board:deleted", ({ boardId: deletedBoardId, chatId: deletedChatId }) => {
      if (deletedBoardId === boardId) {
        if (deletedChatId) {
          queryClient.invalidateQueries({ queryKey: ["boards", deletedChatId] });
        }
        navigate(`/discussion/${chatId}`, { replace: true, state: { openBoards: true } });
      }
    });

    return () => {
      delete window.__codeEditorUpdate;
      socket.emit("leave-board", { boardId });
      socket.disconnect();
      if (pointerMoveHandlerRef.current && editorRef.current)
        editorRef.current.getContainer().removeEventListener("pointermove", pointerMoveHandlerRef.current);
      yjsProviderRef.current?.destroy();
      yjsProviderRef.current = null;
      socketRef.current = null;
      setBoardSocket(null);
      editorRef.current = null;
    };
  }, [boardId, socketToken]);

  // ── Mount ───────────────────────────────────────────────────────────────────
  const handleMount = useCallback((editor) => {
    editorRef.current = editor;
    currentUserId.current = editor.user.id;

    const defaultFilesHandler = editor.externalContentHandlers.files;
    editor.registerExternalContentHandler("files", async info => {
      const files = info.files?.map(f => f.type ? f : new File([f], f.name, { type: "application/octet-stream" }));
      return defaultFilesHandler?.({ ...info, files });
    });

    setEditor(editor);

    // Load records from Y.Map into editor for immediate display (before paint)
    const yMap = yjsDocRef.current?.getMap("canvasRecords");
    if (yMap && yMap.size > 0) {
      const recordsToLoad = [];
      const syncedPageIds = [];
      for (const [key, value] of yMap) {
        if (key.startsWith("instance_presence:") || key.startsWith("instance:")) continue;
        try {
          const record = JSON.parse(value);
          recordsToLoad.push(record);
          if (record.typeName === "page") syncedPageIds.push(record.id);
        } catch {}
      }
      if (recordsToLoad.length > 0) {
        const localPageId = editor.getCurrentPageId();
        editor.store.mergeRemoteChanges(() => {
          editor.store.put(recordsToLoad.map(record =>
            record.parentId?.startsWith("page:") && !syncedPageIds.includes(record.parentId)
              ? { ...record, parentId: localPageId }
              : record
          ));
        });
        if (!canvasReadyRef.current) {
          canvasReadyRef.current = true;
          setCanvasReady(true);
        }
      }
    }

    let lastCursorEmit = 0;
    const handlePointerMove = e => {
      const sock = socketRef.current;
      if (!sock?.connected || !boardId) return;
      const now = Date.now();
      if (now - lastCursorEmit < 66) return;
      lastCursorEmit = now;
      const page = editor.screenToPage({ x: e.clientX, y: e.clientY });
      sock.emit("cursor-move", { boardId, x: page.x, y: page.y });
    };
    pointerMoveHandlerRef.current = handlePointerMove;
    editor.getContainer().addEventListener("pointermove", handlePointerMove);

    window.__codeEditorUpdate = ({ shapeId, code, language }) => {
      isCodeEditorUpdateRef.current = true;
      try {
        editor.updateShape({ id: shapeId, type: "code-block", props: { code, language } });
      } catch (e) { console.error(e); }
      isCodeEditorUpdateRef.current = false;
      const sock = socketRef.current;
      if (sock?.connected) {
        sock.emit("code-editor-update", { boardId, shapeId, code, language });
      }
    };
  }, [board?.yjsState, boardId]);

  // ── Save ────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    alert("handleSave called, type=" + board?.type);
    if (board?.type === "presentation") {
      setIsSaving(true);
      alert("savePresentationRef.current=" + (savePresentationRef.current ? "exists" : "null"));
      try { await savePresentationRef.current?.(); }
      catch (e) { console.error("Save failed:", e); alert("Save failed: " + (e.message || "Unknown error")); }
      finally { setTimeout(() => setIsSaving(false), 1000); }
      return;
    }
    if (board?.type === "document") {
      setIsSaving(true);
      alert("saveDocumentRef.current=" + (saveDocumentRef.current ? "exists" : "null"));
      try { await saveDocumentRef.current?.(); }
      catch (e) { console.error("Save failed:", e); alert("Save failed: " + (e.message || "Unknown error")); }
      finally { setTimeout(() => setIsSaving(false), 1000); }
      return;
    }
    if (!yjsDoc) { alert("[canvasSave] no yjsDoc"); return; }
    setIsSaving(true);
    try {
      const yMap = yjsDoc.getMap("canvasRecords");
      alert("[canvasSave] yMap.size=" + yMap.size);
      let store;
      if (yMap.size > 0) {
        store = {};
        for (const [key, value] of yMap) {
          if (key.startsWith("instance_presence:") || key.startsWith("instance:")) continue;
          try { store[key] = JSON.parse(value); } catch {}
        }
        alert("[canvasSave] from yMap, store keys=" + Object.keys(store).length);
      } else {
        const editor = editorRef.current;
        alert("[canvasSave] editor=" + (editor ? "exists" : "null"));
        if (editor) {
          const snap = getSnapshot(editor.store);
          store = snap?.document?.store;
          alert("[canvasSave] from editor store, keys=" + (store ? Object.keys(store).length : 0));
        }
      }
      alert("[canvasSave] store=" + (store ? "exists, keys=" + Object.keys(store).length : "null"));
      if (!store) { alert("[canvasSave] no store, exiting"); return; }
      await saveBoardState(boardId, { yjsState: JSON.stringify({ document: { store }, session: {} }) });
      alert("[canvasSave] save succeeded");
    } catch (e) { alert("[canvasSave] error: " + e.message); }
    finally { setTimeout(() => setIsSaving(false), 1000); }
  };

  // ── Rename ──────────────────────────────────────────────────────────────────
  const handleRename = useCallback(async () => {
    if (editName.trim() && editName !== boardName) {
      try {
        await updateBoardName(boardId, editName.trim());
        setBoardName(editName.trim());
        socketRef.current?.emit("board-rename", { boardId, name: editName.trim() });
      } catch (e) { console.error("Rename failed:", e); }
    }
    setIsEditingName(false);
  }, [editName, boardName, boardId]);

  // ── Style Panel: always visible regardless of screen size ───────────
  const AlwaysVisibleStylePanel = ({ styles: propStyles, children }) => {
    const fallbackStyles = useRelevantStyles();
    const styles = propStyles ?? fallbackStyles;
    if (!styles) return null;
    return (
      <div className="tlui-style-panel tlui-style-panel__wrapper" data-testid="style.panel">
        <StylePanelContextProvider styles={styles}>
          {children ?? <DefaultStylePanelContent />}
        </StylePanelContextProvider>
      </div>
    );
  };

  // ── Memo ────────────────────────────────────────────────────────────────────
  const isCanvas = board?.type === "canvas";

  const memoComponents = useMemo(() => ({
    RichTextToolbar: CustomRichTextToolbar,
    MainMenu: isCanvas ? CustomMainMenu : null,
    PageMenu: isCanvas ? undefined : null,
    ActionsMenu: isCanvas ? CustomActionsMenu : null,
    StylePanel: isCanvas ? AlwaysVisibleStylePanel : null,
    Toolbar: null,
    ZoomMenu: isCanvas ? DefaultZoomMenu : null,
    NavigationPanel: isCanvas ? DefaultNavigationPanel : null,
    HelperButtons: isCanvas ? undefined : null,
  }), [isCanvas]);

  const memoOverrides = useMemo(() => [{
    actions(editor, actions) { actions["insert-embed"] = { ...actions["insert-embed"], kbd: "" }; return actions; },
    translations: { en: { "action.insert-embed": "Insert embed" } },
  }], []);

  const memoOptions = useMemo(() => ({
    text: { tipTapConfig: { extensions: [...tipTapDefaultExtensions, TaskList, TaskItem.configure({ nested: true })] } },
  }), []);

  const memoAssets = useMemo(() => ({
    upload: async (_asset, file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ src: reader.result });
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }),
  }), []);

  const memoShapeUtils = useMemo(() => [FileShapeUtil, CodeBlockShapeUtil, TableShapeUtil], []);
  const memoAssetUtils = useMemo(() => [FileAssetUtil], []);

  // ── Yjs binding for canvas records ──
  const canvasRecordsMap = useMemo(() => yjsDoc?.getMap("canvasRecords"), [yjsDoc]);
  useYjsTldrawBinding(editor, canvasRecordsMap);

  // Restore canvas records from MongoDB snapshot after Yjs sync (doc/presentation pattern)
  useEffect(() => {
    if (!yjsDoc || !board?.yjsState) return;
    if (board?.type !== "canvas") return;
    const yMap = yjsDoc.getMap("canvasRecords");
    if (yMap.size > 0) {
      if (!canvasReadyRef.current) {
        canvasReadyRef.current = true;
        setCanvasReady(true);
      }
      return;
    }

    const doRestore = () => {
      if (yMap.size > 0) return;
      let snapshot;
      try {
        if (typeof board.yjsState === "string") snapshot = JSON.parse(board.yjsState);
        else if (board.yjsState.data) snapshot = JSON.parse(new TextDecoder().decode(new Uint8Array(board.yjsState.data)));
        else if (board.yjsState instanceof Uint8Array) snapshot = JSON.parse(new TextDecoder().decode(board.yjsState));
      } catch { return; }
      const store = snapshot?.document?.store;
      if (!store) return;
      Y.transact(yjsDoc, () => {
        for (const [id, record] of Object.entries(store)) {
          if (id.startsWith("instance:") || id.startsWith("instance_presence:") || id.startsWith("camera:")) continue;
          yMap.set(id, JSON.stringify(record));
        }
      });
      if (!canvasReadyRef.current) {
        canvasReadyRef.current = true;
        setCanvasReady(true);
      }
    };

    const provider = yjsProviderRef?.current;
    if (provider) {
      provider._onSyncComplete = doRestore;
      if (provider._syncCompleted) doRestore();
    }

    const timer = setTimeout(doRestore, 10000);
    return () => {
      if (provider && provider._onSyncComplete === doRestore) provider._onSyncComplete = null;
      clearTimeout(timer);
    };
  }, [yjsDoc, board?.yjsState]);

  // Watch Y.Map for data arriving via socket sync (marks canvas ready when data appears)
  useEffect(() => {
    if (!canvasRecordsMap) return;
    if (canvasReadyRef.current) return;
    if (canvasRecordsMap.size > 0) {
      canvasReadyRef.current = true;
      setCanvasReady(true);
      return;
    }
    const obs = () => {
      if (canvasRecordsMap.size > 0 && !canvasReadyRef.current) {
        canvasReadyRef.current = true;
        setCanvasReady(true);
      }
    };
    canvasRecordsMap.observe(obs);
    return () => canvasRecordsMap.unobserve(obs);
  }, [canvasRecordsMap]);

  // Expose canvas records Y.Map for custom shape components (table, file, etc.)
  useEffect(() => {
    if (board?.type === "document" || board?.type === "presentation") return;
    window.__activeRecordsMap = canvasRecordsMap;
    return () => { if (window.__activeRecordsMap === canvasRecordsMap) window.__activeRecordsMap = null; };
  }, [canvasRecordsMap, board?.type]);

  // ── Discussion — Handlers ──────────────────────────────────────────────
  const handleSendAnnouncement = useCallback(() => {
    const text = announceInput.trim();
    if (!text || !socketRef.current?.connected) return;
    socketRef.current.emit("workspace:announce", { boardId, content: text });
    setAnnounceInput("");
  }, [announceInput, boardId]);

  const handleSendMessage = useCallback(() => {
    const text = messageInput.trim();
    if (!text || !socketRef.current?.connected) return;
    const mentionRegex = /@([\w.]+)/g;
    const mentionIds = [];
    let match;
    while ((match = mentionRegex.exec(text)) !== null) {
      const user = connectedUsers.find(u => u.username === match[1]);
      if (user) mentionIds.push(user.userId);
    }
    socketRef.current.emit("workspace:send", { boardId, content: text, mentions: mentionIds });
    setMessageInput("");
    setMentionPopup(null);
  }, [messageInput, boardId, connectedUsers]);

  const handleMessageInput = useCallback((val) => {
    setMessageInput(val);
    const atIdx = val.lastIndexOf("@");
    if (atIdx !== -1 && (atIdx === 0 || val[atIdx - 1] === " ")) {
      const query = val.slice(atIdx + 1).split(" ")[0];
      if (query !== undefined) {
        setMentionPopup({ query, atIdx });
        return;
      }
    }
    setMentionPopup(null);
  }, []);

  const selectMention = useCallback((username) => {
    if (!mentionPopup) return;
    const before = messageInput.slice(0, mentionPopup.atIdx);
    const after = messageInput.slice(mentionPopup.atIdx + mentionPopup.query.length + 1);
    setMessageInput(`${before}@${username} ${after}`);
    setMentionPopup(null);
  }, [mentionPopup, messageInput]);

  const handleMentionToastClick = useCallback((n) => {
    setDockOpen(true);
    setUnreadCount(0);
    setMentionNotifs(prev => prev.filter(x => x.id !== n.id));
    const target = workspaceMessages.find(m => m._id === n.messageId);
    if (target) {
      setHighlightedMsgId(target._id);
      setTimeout(() => setHighlightedMsgId(null), 4500);
      setTimeout(() => {
        if (messagesListRef.current) {
          const el = messagesListRef.current.querySelector(`[data-msg-id="${target._id}"]`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 100);
    }
  }, [workspaceMessages]);

  // ── Loading / not-found ─────────────────────────────────────────────────────
  if (isLoading) return (
    <div className="h-screen bg-bg flex items-center justify-center relative overflow-hidden">
      <div className="flex flex-col items-center gap-5 relative z-10">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
          <div className="absolute w-8 h-8 rounded-full border border-purple-500/30 border-b-purple-400 animate-spin" style={{ animationDuration: "1.4s", animationDirection: "reverse" }} />
          <LayoutTemplate className="w-4 h-4 text-primary-400 absolute" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-text-tertiary">Loading Board</p>
      </div>
    </div>
  );

  if (!board) return (
    <div className="h-screen bg-bg flex items-center justify-center flex-col gap-4 relative overflow-hidden">
      <div className="w-14 h-14 rounded-2xl bg-surface border border-border flex items-center justify-center mb-2">
        <LayoutTemplate className="w-6 h-6 text-text-tertiary" />
      </div>
      <p className="text-text-tertiary text-base font-medium">Board not found</p>
      <Link to={`/discussion/${chatId}`} state={{ openBoards: true }} className="text-sm font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1.5 px-4 py-2 rounded-xl hover:bg-primary-500/10 border border-transparent hover:border-primary-500/20">
        <ChevronLeft className="w-4 h-4" /> Back to Boards
      </Link>
    </div>
  );

  // ── Render ──────────────────────────────────────────────────────────────────
  const HEADER_H = 60;

  return (
    <div className="h-screen w-screen bg-bg text-text-primary overflow-hidden"
         style={{ paddingTop: HEADER_H }}>

      <style>{`
        html, body, #root { overflow:hidden !important; height:100% !important; width:100% !important; }
        
        /* rich text */
        .tlui-tooltip { display:none !important; }
        .tl-rich-text h1 { font-size:1.8em; font-weight:700; }
        .tl-rich-text h2 { font-size:1.4em; font-weight:600; }
        .tl-rich-text h3 { font-size:1.15em; font-weight:600; }
        .tl-rich-text ul[data-type="taskList"] { list-style:none; padding-left:0; }
        .tl-rich-text ul[data-type="taskList"] li { display:flex; align-items:flex-start; gap:.5em; }
        .tl-rich-text ul[data-type="taskList"] li > label { flex-shrink:0; margin-top:.15em; }
        .tl-rich-text ul[data-type="taskList"] li > div { flex:1; }

        /* zoom controls — hide on small screens, show on big */
        @media (max-width: 767px) { .tlui-navigation-panel { display:none !important; } }
        @media (min-width: 768px) { .tlui-navigation-panel { display:flex !important; } }

        /* header animation */
        @keyframes hdrDown { from{opacity:0;transform:translateY(-10px)} to{opacity:1;transform:translateY(0)} }
        .hdr-down { animation: hdrDown .4s cubic-bezier(0.16,1,0.3,1) both; }

        @keyframes savePulse { 0%,100%{opacity:1} 50%{opacity:.45} }
        .save-pulse { animation: savePulse 1.2s ease-in-out infinite; }
        @keyframes announceIn { from{opacity:0;transform:translateY(-12px) scale(0.96)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes mentionIn { from{opacity:0;transform:translateX(20px) scale(0.96)} to{opacity:1;transform:translateX(0) scale(1)} }
        .animate-announce-in { animation: announceIn 0.35s cubic-bezier(0.16,1,0.3,1) both; }
        .animate-mention-in  { animation: mentionIn 0.35s cubic-bezier(0.16,1,0.3,1) both; }
        @keyframes highlightPulse { 0%,100%{box-shadow:0 0 0 1px color-mix(in oklab, var(--ax-primary-500), transparent 60%),0 0 20px color-mix(in oklab, var(--ax-primary-500), transparent 85%)} 50%{box-shadow:0 0 0 2px color-mix(in oklab, var(--ax-primary-500), transparent 40%),0 0 30px color-mix(in oklab, var(--ax-primary-500), transparent 75%)} }
        .msg-highlight { animation: highlightPulse 1.5s ease-in-out 3; }
      `}</style>

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
<div
  className="fixed top-0 left-0 right-0 z-[1001] flex items-center justify-between px-2 sm:px-4 lg:px-6 hdr-down p-4 border-b"
  style={{ height: HEADER_H, background:"var(--ax-surface)", borderColor:"var(--ax-border)" }}
>
  {/* left - Magnified & Expanded Profile */}
  <div className="flex items-center gap-4">
    <Link 
      to={`/discussion/${chatId}`}
      state={{ openBoards: true }}
      className="p-2 hover:bg-surface-hover rounded-full transition-colors shrink-0"
    >
      <ChevronLeft className="w-5 h-5 text-text-tertiary" />
    </Link>

    {/* Premium Extended Wide Workspace Indicator Block */}
    <div className="min-w-0 sm:min-w-[180px] lg:min-w-[280px] max-w-xl bg-[var(--ax-surface)] rounded-2xl p-1.5 px-2 border border-[var(--ax-border)] flex items-center gap-4 group/badge">

      {/* Solid Icon Chamber */}
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--ax-surface-hover)] border border-[var(--ax-border)]">
        <LayoutTemplate className="w-4.5 h-4.5 text-primary-400" />
      </div>

      {/* Dynamic Name Stack Container - Highly Scaled for Width */}
      <div className="flex-1 min-w-0 relative z-10">
        {isEditingName ? (
          <div className="flex items-center gap-2 w-full">
            <input 
              autoFocus 
              value={editName} 
              onChange={e => setEditName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleRename(); if (e.key === "Escape") { setEditName(boardName); setIsEditingName(false); } }}
              className="w-full bg-bg/90 border border-primary-500/40 focus:border-primary-400 text-[var(--ax-text-primary)] text-sm rounded-xl px-3 py-1.5 outline-none font-medium placeholder:text-text-tertiary"
              style={{ boxShadow:"0 0 0 3px color-mix(in oklab, var(--ax-primary-500), transparent 92%)" }} 
            />
            <button 
              onClick={handleRename} 
              className="p-1.5 rounded-lg text-emerald-400 hover:text-[var(--ax-text-primary)] hover:bg-emerald-500/20 border border-transparent hover:border-emerald-500/30 transition-colors shrink-0"
            >
              <Check className="w-4 h-4" />
            </button>
            <button 
              onClick={() => { setEditName(boardName); setIsEditingName(false); }} 
              className="p-1.5 rounded-lg text-rose-400 hover:text-[var(--ax-text-primary)] hover:bg-rose-500/20 border border-transparent hover:border-rose-500/30 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 group/name w-full">
            <div className="flex flex-col justify-center min-w-0 flex-1">
              <h1 className="font-bold text-text-primary text-sm md:text-base tracking-tight cursor-default max-w-[28vw] truncate">
                {boardName}
              </h1>
            </div>
            <button 
              onClick={() => setIsEditingName(true)} 
              className="p-1.5 rounded-lg text-text-tertiary hover:text-primary-400 opacity-0 group-hover/badge:opacity-100 hover:bg-primary-500/10 border border-transparent hover:border-primary-500/20 transition-all duration-200 shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  </div>

  {/* right */}
  <div className="flex items-center gap-1 sm:gap-2 lg:gap-3">
    {/* live badge */}
    <div className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold border transition-all duration-300 ${isConnected ? "bg-emerald-500/8 text-emerald-400 border-emerald-500/20 shadow-lg shadow-emerald-500/5" : "bg-red-500/8 text-red-400 border-red-500/20"}`}>
      {isConnected ? (
        <><span className="relative flex h-1.5 w-1.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" style={{ boxShadow:"0 0 6px color-mix(in oklab, var(--ax-success-400), transparent 20%)" }} /></span><Wifi className="w-3.5 h-3.5" />Live</>
      ) : (
        <><span className="w-1.5 h-1.5 rounded-full bg-red-400" /><WifiOff className="w-3.5 h-3.5" />Offline</>
      )}
    </div>

    {/* save */}
    <button type="button" onClick={handleSave} disabled={isSaving}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 ${isSaving ? "bg-amber-500/15 text-amber-300 border-amber-500/30 cursor-not-allowed save-pulse" : "bg-surface-hover/60 hover:bg-primary-500/15 text-text-secondary hover:text-primary-300 border-border-strong/50 hover:border-primary-500/30 shadow-md"}`}
      style={!isSaving ? { boxShadow:"inset 0 1px 0 var(--ax-border)" } : {}}>
      <Save className="w-4 h-4" />
      {isSaving ? "Saving..." : "Save"}
    </button>

    {/* members */}
    <div className="hidden sm:flex items-center gap-2.5 px-4 py-2 rounded-xl border transition-all duration-200 shadow-md"
      style={{ background:"color-mix(in oklab, var(--ax-surface-hover), transparent 40%)", borderColor:"color-mix(in oklab, var(--ax-border-strong), transparent 60%)" }}>
      <ActiveMembers members={connectedUsers} />
      {connectedUsers.length === 0 && <span className="text-[11px] text-text-tertiary font-medium">No collaborators</span>}
    </div>
  </div>
</div>

      {/* ── CANVAS — render embedded Tldraw only for actual canvas boards ── */}
      {isCanvas && (
      <div style={{ position:"absolute", top:56, left:0, right:0, bottom:0, overflow:"hidden" }}>
        {!canvasReady && (
          <div className="absolute inset-0 z-50 flex items-center justify-center" style={{ background:"var(--ax-bg)" }}>
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
              <p className="text-[11px] font-bold uppercase tracking-widest text-text-tertiary">Loading Canvas</p>
            </div>
          </div>
        )}
        <Tldraw
          onMount={handleMount}
          components={memoComponents}
          overrides={memoOverrides}
          options={memoOptions}
          assets={memoAssets}
          shapeUtils={memoShapeUtils}
          assetUtils={memoAssetUtils}
          licenseKey="tldraw-2026-08-11/WyJfaGNvUF9rayIsWyIqIl0sMTYsIjIwMjYtMDgtMTEiXQ.Ex+QRwGptkMJDo1icDqmhZd8HJMg7uFxPTXNFUkrBg6+wWvNv0l3XjmH+ARIwHebXifjG2yvJDN4lxlD0y0tFQ"
        >
          <CanvasToolbar boardType={board?.type} />
        </Tldraw>
      </div>
      )}

      {/* ── DOCUMENT VIEW — overlay on top of canvas ── */}
      {board?.type === "document" && (
        <div style={{ position:"absolute", top:HEADER_H, left:0, right:0, bottom:0, zIndex:10, pointerEvents:"auto" }} className="flex flex-col">
          <BoardDocumentView
            boardId={boardId}
            boardName={board?.name}
            yjsDoc={yjsDoc}
            currentUser={authUser}
            initialContent={board.content}
            saveRef={saveDocumentRef}
            assistantRef={assistantRef}
            socket={boardSocket}
            connectedUsers={connectedUsers}
            yjsProviderRef={yjsProviderRef}
          />
        </div>
      )}

      {/* ── PRESENTATION VIEW — overlay on top of canvas ── */}
      {board?.type === "presentation" && (
        <div style={{ position:"absolute", top:HEADER_H, left:0, right:0, bottom:0, zIndex:10, pointerEvents:"auto" }} className="flex flex-col">
          <BoardPresentationView
            boardId={boardId}
            boardName={board?.name}
            yjsDoc={yjsDoc}
            currentUser={authUser}
            initialContent={board.content}
            saveRef={savePresentationRef}
            assistantRef={assistantRef}
            socket={boardSocket}
            connectedUsers={connectedUsers}
            yjsProviderRef={yjsProviderRef}
          />
        </div>
      )}

      {/* ── Floating Docks — same position, only one open at a time ──────── */}

      {/* Team Discussion Panel */}
      {dockOpen && (
        <div
          className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-[1002] w-[80vw] max-w-[300px] sm:w-[300px] h-[65vh] max-h-[80vh] sm:max-h-[700px] flex flex-col rounded-2xl overflow-hidden transition-all duration-300 border"
          style={{
            background:"var(--ax-surface)",
            borderColor:"var(--ax-border)",

          }}
        >
          {/* Dock Header */}
          <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0"
            style={{ borderColor: "var(--ax-border)" }}>
            <div className="flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-primary-400" />
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
                Team Discussion
              </span>
            </div>
            <button onClick={() => { setDockOpen(false); }}
              className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-[var(--ax-surface-hover)] transition-all duration-200 active:scale-90">
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          </div>

          {/* Broadcast Section */}
          <div className="shrink-0 border-b border-primary-500/8 relative">
            <button onClick={() => setBroadcastOpen(p => !p)}
              className="flex items-center justify-between w-full px-3 py-1 hover:bg-surface-hover/30 transition-all duration-200">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-md bg-amber-500/10 flex items-center justify-center">
                  <Megaphone className="w-3 h-3 text-amber-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Broadcast</span>
              </div>
              <ChevronRight className={`w-3 h-3 text-text-tertiary transition-all duration-200 ${broadcastOpen ? "rotate-90" : ""}`} />
            </button>
            {broadcastOpen && (
              <div className="px-3 pb-2 pt-0.5 space-y-1.5">
                <textarea value={announceInput} onChange={e => setAnnounceInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendAnnouncement(); } }}
                  maxLength={150} rows={1} placeholder="Type announcement..."
                  className="w-full bg-bg/80 border border-primary-500/12 focus:border-primary-500/30 text-[var(--ax-text-primary)] text-[12px] rounded-xl px-2.5 py-1.5 outline-none resize-none placeholder:text-text-tertiary transition-all duration-200 overflow-hidden" />
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-text-tertiary">{announceInput.length}/150</span>
                  <button onClick={handleSendAnnouncement}
                    disabled={!announceInput.trim() || !socketRef.current?.connected}
                    className="px-2.5 py-1 text-[10px] font-bold text-white rounded-lg transition-all duration-200 active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ background: announceInput.trim() ? "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-500))" : "color-mix(in oklab, var(--ax-primary-500), transparent 80%)", boxShadow: announceInput.trim() ? "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 70%)" : "none" }}>
                    Send
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Discussion Section */}
          <div className="flex-1 flex flex-col min-h-0 relative">
            <div className="flex items-center justify-between px-3 py-1 border-b border-primary-500/8 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-md bg-primary-500/10 flex items-center justify-center">
                  <MessageSquare className="w-3 h-3 text-primary-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Team Discussion</span>
                {unreadCount > 0 && (
                  <span className="text-[9px] font-bold text-white bg-primary-500 px-1.5 py-0.5 rounded-full">{unreadCount > 99 ? "99+" : unreadCount}</span>
                )}
              </div>
              <Users className="w-3 h-3 text-text-tertiary" />
            </div>

            <div ref={messagesListRef} className="flex-1 overflow-y-auto px-2 py-2 space-y-2 min-h-0 custom-scrollbar-talks">
              {workspaceMessages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <div className="w-9 h-9 rounded-xl bg-surface-hover/50 flex items-center justify-center mb-2 ring-1 ring-border-strong/30">
                    <MessageSquare className="w-4 h-4 text-text-tertiary" />
                  </div>
                  <p className="text-[11px] text-text-tertiary font-medium">No messages yet</p>
                  <p className="text-[9px] text-text-tertiary mt-0.5">Start the discussion</p>
                </div>
              )}
              {workspaceMessages.map((msg, idx) => {
                const isOwn = msg.sender?._id === mongoUserIdRef.current;
                return (
                  <div key={msg._id || idx} data-msg-id={msg._id} className={`flex items-start gap-2 ${isOwn ? "flex-row-reverse" : ""} ${highlightedMsgId === msg._id ? "msg-highlight rounded-xl px-2 py-1 -mx-2" : ""}`}>
                    <div className="w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5 ring-1 ring-white/10"
                      style={{ backgroundColor: connectedUsers.find(u => u.userId === msg.sender?._id)?.color || "var(--ax-primary-500)", boxShadow: `0 0 10px ${(connectedUsers.find(u => u.userId === msg.sender?._id)?.color || "var(--ax-primary-500)")}40` }}>
                      {msg.sender?.username?.charAt(0)?.toUpperCase() || "?"}
                    </div>
                    <div className={`flex flex-col ${isOwn ? "items-end" : "items-start"} max-w-[80%]`}>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[10px] font-semibold text-text-tertiary">{msg.sender?.username || "Unknown"}</span>
                        <span className="text-[8px] text-text-tertiary">{msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : ""}</span>
                      </div>
                      <div className="rounded-xl px-2 py-1 text-[11px] leading-relaxed break-words max-w-full bg-surface-hover/50 text-text-secondary border border-border-strong/20 transition-colors hover:border-primary-500/10"
                        style={{ overflowWrap:"break-word", wordBreak:"break-word" }}>
                        {renderMentions(msg.content)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Message Input */}
            <div className="relative shrink-0 px-3 py-2 border-t border-primary-500/8">
              {mentionPopup && (() => {
                const filtered = connectedUsers.filter(u =>
                  u.username?.toLowerCase().includes(mentionPopup.query.toLowerCase()) &&
                  u.userId !== mongoUserIdRef.current
                );
                if (filtered.length === 0) return null;
                return (
                  <>
                    <div className="fixed inset-0 z-[1]" onClick={() => setMentionPopup(null)} />
                    <div className="absolute bottom-full left-3 right-3 mb-2 rounded-xl overflow-hidden z-[2]"
                      style={{ background:"color-mix(in oklab, var(--ax-bg-elevated), transparent 3%)", border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 80%)", boxShadow:"0 8px 30px rgba(0,0,0,0.8)" }}>
                      <div className="text-[9px] font-bold uppercase tracking-widest text-text-tertiary px-3 py-1.5 border-b border-border/60">Mention</div>
                      {filtered.map(u => (
                        <button key={u.userId} onClick={() => selectMention(u.username)}
                          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-hover/60 transition-colors text-left">
                          <div className="w-5 h-5 rounded-lg flex items-center justify-center text-[8px] font-bold text-white shrink-0"
                            style={{ backgroundColor: u.color || "var(--ax-primary-500)" }}>{u.username?.charAt(0)?.toUpperCase() || "?"}</div>
                          <span className="text-[11px] text-text-secondary">@{u.username}</span>
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}
              <div className="flex items-center gap-2">
                <textarea value={messageInput} onChange={e => handleMessageInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } if (e.key === "Escape") setMentionPopup(null); }}
                  maxLength={300} rows={1} placeholder="Type a message... @mention"
                  className="flex-1 bg-bg/80 border border-primary-500/12 focus:border-primary-500/30 text-[var(--ax-text-primary)] text-[12px] rounded-xl px-3 py-2 outline-none resize-none placeholder:text-text-tertiary transition-all duration-200 overflow-hidden"
                  style={{ maxHeight:"80px" }} />
                <button onClick={handleSendMessage}
                  disabled={!messageInput.trim() || !socketRef.current?.connected}
                  className="w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-200 active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                  style={{ background: messageInput.trim() ? "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-500))" : "color-mix(in oklab, var(--ax-primary-500), transparent 85%)", boxShadow: messageInput.trim() ? "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 70%)" : "none" }}>
                  <Send className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
            </div>
          </div>

          <style>{`
            .custom-scrollbar-talks::-webkit-scrollbar { width: 4px; }
            .custom-scrollbar-talks::-webkit-scrollbar-track { background: transparent; }
            .custom-scrollbar-talks::-webkit-scrollbar-thumb { background: color-mix(in oklab, var(--ax-primary-500), transparent 85%); border-radius: 999px; }
            .custom-scrollbar-talks::-webkit-scrollbar-thumb:hover { background: color-mix(in oklab, var(--ax-primary-500), transparent 70%); }
          `}</style>
        </div>
      )}

      {/* Sprint Planner Panel */}
      <SprintPlannerPanel
        boardId={boardId}
        socket={boardSocket}
        participants={participants}
        onClose={() => { setSprintOpen(false); }}
        collapsed={!sprintOpen}
      />

      {/* Shared Resources Panel */}
      <SharedResourcesPanel
        boardId={boardId}
        socket={boardSocket}
        onClose={() => { setResourcesOpen(false); }}
        collapsed={!resourcesOpen}
      />

      {/* Music Panel — always mounted so YouTube player survives collapse */}
      <MusicPanel
        socket={boardSocket}
        boardId={boardId}
        chatId={chatId}
        userId={mongoUserIdRef.current}
        onClose={() => { setMusicDockOpen(false); }}
        collapsed={!musicDockOpen}
        highlightSongId={highlightSongId}
        onClearHighlight={() => setHighlightSongId(null)}
      />

      {/* AI Assistant Panel */}
      <AiAssistantPanel
        boardId={boardId}
        onClose={() => { setAiDockOpen(false); }}
        collapsed={!aiDockOpen}
        onGetSnapshot={() => {
          if (board?.type === "document" || board?.type === "presentation") {
            return assistantRef.current?.getSnapshot?.();
          }
          if (!editorRef.current) return undefined;
          const editor = editorRef.current;
          return {
            snapshot: getSnapshot(editor.store),
            currentPageId: editor.getCurrentPageId()
          };
        }}
      />

      {/* ── Collapsed Team Discussion Button ──────────────────────────────── */}
      {!(musicDockOpen || dockOpen || aiDockOpen || resourcesOpen || sprintOpen) && (
        <button
          onClick={() => { setDockOpen(true); setMusicDockOpen(false); setAiDockOpen(false); setResourcesOpen(false); setSprintOpen(false); setUnreadCount(0); }}
          className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
          style={{
            top: "calc(50% - 96px)",
          background:"color-mix(in oklab, #10b981, transparent 70%)",
            border:"1px solid color-mix(in oklab, #10b981, transparent 45%)",
            boxShadow:"0 0 0 1px color-mix(in oklab, #10b981, transparent 85%)",
          }}
        >
          <MessageSquare className="w-[18px] h-[18px] text-emerald-400" />
          {unreadCount > 0 && (
            <>
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary-500 animate-ping opacity-60" />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary-500 flex items-center justify-center text-[8px] font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            </>
          )}
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap "
              >
              Team Discussion
            </span>
          </div>
        </button>
      )}

      {/* ── Collapsed Sprint Button ────────────────────────────────────────── */}
      {!(musicDockOpen || dockOpen || aiDockOpen || resourcesOpen || sprintOpen) && (
        <button
          onClick={() => { setSprintOpen(true); setDockOpen(false); setMusicDockOpen(false); setAiDockOpen(false); setResourcesOpen(false); }}
          className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
          style={{
            top: "calc(50% - 48px)",
          background:"color-mix(in oklab, #6366f1, transparent 70%)",
            border:"1px solid color-mix(in oklab, #6366f1, transparent 45%)",
            boxShadow:"0 0 0 1px color-mix(in oklab, #6366f1, transparent 85%)",
          }}
        >
          <ListTodo className="w-[18px] h-[18px] text-indigo-400" />
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap "
              >
              Sprint Planner
            </span>
          </div>
        </button>
      )}

      {/* ── Collapsed Resources Button ─────────────────────────────────────── */}
      {!(musicDockOpen || dockOpen || aiDockOpen || resourcesOpen || sprintOpen) && (
        <button
          onClick={() => { setResourcesOpen(true); setDockOpen(false); setMusicDockOpen(false); setAiDockOpen(false); setSprintOpen(false); }}
          className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
          style={{
            top: "calc(50%)",
            background:"color-mix(in oklab, #f59e0b, transparent 70%)",
            border:"1px solid color-mix(in oklab, #f59e0b, transparent 45%)",
            boxShadow:"0 0 0 1px color-mix(in oklab, #f59e0b, transparent 85%)",
          }}
        >
          <FolderOpen className="w-[18px] h-[18px] text-amber-400" />
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap "
              >
              Shared Resources
            </span>
          </div>
        </button>
      )}

      {/* ── Collapsed Music Button ────────────────────────────────────────── */}
      {!(musicDockOpen || dockOpen || aiDockOpen || resourcesOpen || sprintOpen) && (
        <button
          onClick={() => { setMusicDockOpen(true); setDockOpen(false); setAiDockOpen(false); setResourcesOpen(false); setSprintOpen(false); }}
          className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
          style={{
            top: "calc(50% + 48px)",
          background:"color-mix(in oklab, #ec4899, transparent 70%)",
            border:"1px solid color-mix(in oklab, #ec4899, transparent 45%)",
            boxShadow:"0 0 0 1px color-mix(in oklab, #ec4899, transparent 85%)",
          }}
        >
          <Music className="w-[18px] h-[18px] text-pink-400" />
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap "
              >
              Music Lounge
            </span>
          </div>
        </button>
      )}

      {/* ── Collapsed AI Assistant Button ─────────────────────────────────── */}
      {!(musicDockOpen || dockOpen || aiDockOpen || resourcesOpen || sprintOpen) && (
        <button
          onClick={() => { setAiDockOpen(true); setDockOpen(false); setMusicDockOpen(false); setResourcesOpen(false); setSprintOpen(false); }}
          className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
          style={{
            top: "calc(50% + 96px)",
          background:"color-mix(in oklab, #06b6d4, transparent 70%)",
            border:"1px solid color-mix(in oklab, #06b6d4, transparent 45%)",
            boxShadow:"0 0 0 1px color-mix(in oklab, #06b6d4, transparent 85%)",
          }}
        >
          <Bot className="w-[18px] h-[18px] text-cyan-400" />
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap "
              >
              Workspace Assistant
            </span>
          </div>
        </button>
      )}

      {/* ── Announcement Toasts (portal) ──────────────────────────────────── */}
      {announcements.length > 0 && createPortal(
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none">
          {announcements.map(a => (
            <div
              key={a.id}
              className="pointer-events-auto rounded-2xl px-5 py-3 flex items-center gap-3 min-w-[260px] sm:min-w-[280px] max-w-md animate-announce-in"
              style={{
                background:"var(--ax-surface)",
                border:"1px solid color-mix(in oklab, var(--ax-warning-500), transparent 75%)",
                boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
              }}
            >
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background:"color-mix(in oklab, var(--ax-warning-500), transparent 88%)", border:"1px solid color-mix(in oklab, var(--ax-warning-500), transparent 80%)" }}>
                <Megaphone className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-amber-300 truncate">Broadcast from {a.sender}</p>
                <p className="text-xs text-text-secondary mt-0.5 leading-relaxed break-words" style={{ overflowWrap:"break-word", wordBreak:"break-word" }}>{a.content}</p>
              </div>
              <button
                onClick={() => setAnnouncements(prev => prev.filter(x => x.id !== a.id))}
                className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
              >
                <X className="w-3 h-3 text-text-tertiary" />
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}

      {/* ── Mention Toasts (portal) ───────────────────────────────────────── */}
      {mentionNotifs.length > 0 && createPortal(
        <div className="fixed bottom-24 right-6 z-[9999] flex flex-col items-end gap-2">
          {mentionNotifs.map(n => (
            <div
              key={n.id}
              onClick={() => handleMentionToastClick(n)}
              className="rounded-2xl px-4 py-3 flex items-start gap-3 min-w-[200px] sm:min-w-[220px] max-w-xs animate-mention-in cursor-pointer hover:border-primary-500/40 transition-colors"
              style={{
                background:"var(--ax-surface)",
                border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 75%)",
                boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
              }}
            >
              <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ background:"color-mix(in oklab, var(--ax-primary-500), transparent 88%)", border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 80%)" }}>
                <Bell className="w-3.5 h-3.5 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-primary-300">@{n.from} mentioned you</p>
                <p className="text-[11px] text-text-tertiary mt-0.5 truncate">{n.content}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); setMentionNotifs(prev => prev.filter(x => x.id !== n.id)); }}
                className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
              >
                <X className="w-3 h-3 text-text-tertiary" />
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}

      {/* ── Countdown Alerts (isolated component, manages own timer) ── */}
      <CountdownAlerts
        countdownAlerts={countdownAlerts}
        onDismiss={(id) => setCountdownAlerts(prev => prev.filter(x => x.id !== id))}
        onActivate={(songId, id) => {
          setMusicDockOpen(true);
          setDockOpen(false);
          setHighlightSongId(songId);
          setCountdownAlerts(prev => prev.filter(x => x.id !== id));
        }}
      />

    </div>
  );
};
