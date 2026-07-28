/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  useEditor,
  useValue,
  useIsEditing,
  T,
} from "@tldraw/editor";
import { EditorView, basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";

const LANG_MAP = {
  javascript:  () => javascript(),
  typescript:  () => javascript({ typescript: true }),
  python:      () => python(),
  html:        () => html(),
  css:         () => css(),
  c:           () => cpp(),
  "c++":       () => cpp(),
  java:        () => java(),
};

const LANG_OPTIONS = ["Javascript", "Typescript", "Python", "HTML", "CSS", "C", "C++", "Java"];

const LANG_DEFAULTS = {
  Javascript: `console.log("Hello, World!");`,
  Typescript: `console.log("Hello, World!");`,
  Python: `print("Hello, World!")`,
  HTML: `<h1>Hello, World!</h1>`,
  CSS: `/* Hello, World! */`,
  C: `#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}`,
  "C++": `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}`,
  Java: `public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}`,
};
const DEFAULT_CODE = LANG_DEFAULTS.Javascript;

function CodeBlockComponent({ shape }) {
  const editor = useEditor();
  const editorRef = useRef(null);
  const viewRef = useRef(null);
  const syncTimerRef = useRef(null);
  const latestLangRef = useRef(shape.props.language);

  const isEditing = useIsEditing(shape.id);
  const isDark = useValue("isDark", () => editor.user.getIsDarkMode(), [editor]);
  const isSelected = useValue("isSelected", () => editor.getSelectedShapeIds().includes(shape.id), [editor]);
  const shapeCode = shape.props.code;
  const shapeLang = shape.props.language;

  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);

  useEffect(() => {
    latestLangRef.current = shapeLang;
  }, [shapeLang]);

  useEffect(() => {
    if (!langOpen) return;
    const handler = (e) => { if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false); };
    document.addEventListener("pointerdown", handler, true);
    return () => document.removeEventListener("pointerdown", handler, true);
  }, [langOpen]);

  useEffect(() => {
    if (!isEditing) {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
      return;
    }
    if (!editorRef.current) return;

    const lookUpKey = shapeLang.toLowerCase();
    const langExtension = (LANG_MAP[lookUpKey] || LANG_MAP.javascript)();
    const extensions = [
      basicSetup,
      langExtension,
      EditorView.updateListener.of((update) => {
        if (!update.docChanged) return;
        const newCode = update.state.doc.toString();
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          window.__codeEditorUpdate?.({ shapeId: shape.id, code: newCode, language: latestLangRef.current });
        }, 150);
      }),
      EditorView.theme({
        "&": { height: "100%", fontSize: "13px" },
        ".cm-scroller": { overflow: "auto", fontFamily: "'JetBrains Mono','Fira Code',monospace", scrollbarWidth: "thin", scrollbarColor: isDark ? "rgba(148,163,184,0.2) transparent" : "rgba(100,116,139,0.2) transparent" },
        ".cm-scroller::-webkit-scrollbar": { width: "6px", height: "6px" },
        ".cm-scroller::-webkit-scrollbar-track": { background: "transparent" },
        ".cm-scroller::-webkit-scrollbar-thumb": { background: isDark ? "rgba(148,163,184,0.2)" : "rgba(100,116,139,0.2)", borderRadius: "3px" },
        ".cm-scroller::-webkit-scrollbar-corner": { background: "transparent" },
      }),
    ];
    if (isDark) extensions.push(oneDark);

    const view = new EditorView({
      state: EditorState.create({ doc: shapeCode, extensions }),
      parent: editorRef.current,
    });
    viewRef.current = view;
    view.focus();

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, isDark, shapeLang, shape.id]);

  useEffect(() => {
    if (!isEditing || !viewRef.current) return;
    const current = viewRef.current.state.doc.toString();
    if (current !== shapeCode) {
      viewRef.current.dispatch({
        changes: { from: 0, to: current.length, insert: shapeCode },
      });
    }
  }, [shapeCode, isEditing]);

  const handleLangChange = useCallback((newLang) => {
    if (newLang === shapeLang) return;
    const defaultCode = LANG_DEFAULTS[newLang] || LANG_DEFAULTS.Javascript;
    latestLangRef.current = newLang;
    setLangOpen(false);
    editor.updateShape({ id: shape.id, type: "code-block", props: { code: defaultCode, language: newLang } });
  }, [shapeLang, editor, shape.id]);

  if (!isEditing) {
    return (
      <HTMLContainer>
        <div
          style={{
            width: "100%", height: "100%", overflow: "hidden", borderRadius: 12,
            background: isDark ? "rgb(8,12,22)" : "#f8f9fa",
            border: isSelected ? "2px solid rgba(99,102,241,0.45)" : "1px solid rgba(99,102,241,0.12)",
            display: "flex", flexDirection: "column", boxSizing: "border-box",
          }}
        >
          <div
            style={{
              padding: "4px 10px", fontSize: 11, fontWeight: 600,
              background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
              color: isDark ? "#94a3b8" : "#64748b",
              borderBottom: "1px solid rgba(99,102,241,0.12)",
              display: "flex", alignItems: "center", gap: 8,
              position: "relative",
            }}
          >
            <div style={{
              position: "absolute", top: 0, left: 12, right: 12, height: 1,
              background: "linear-gradient(90deg, transparent, rgba(99,102,241,0.2), transparent)",
              pointerEvents: "none",
            }} />
            <span style={{ opacity: 0.6 }}>{"</>"}</span>
            <span>{shapeLang}</span>
          </div>
          <pre
            style={{
              flex: 1, margin: 0, padding: "8px 12px", overflow: "hidden",
              fontFamily: "'JetBrains Mono','Fira Code',monospace", fontSize: 12,
              color: isDark ? "#e2e8f0" : "#1e293b",
              whiteSpace: "pre-wrap", wordBreak: "break-all",
            }}
          >
            <code>{shapeCode}</code>
          </pre>
        </div>
      </HTMLContainer>
    );
  }

  return (
    <HTMLContainer>
      <div
        style={{
          width: "100%", height: "100%", borderRadius: 12, overflow: "hidden",
          border: "2px solid rgba(99,102,241,0.35)",
          display: "flex", flexDirection: "column", boxSizing: "border-box",
          background: isDark ? "rgb(8,12,22)" : "#f8f9fa",
          boxShadow: "0 0 12px rgba(99,102,241,0.25)",
          pointerEvents: "auto", position: "relative",
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex", alignItems: "center", gap: 6, padding: "3px 8px", height: 28,
            background: isDark ? "rgb(8,12,22)" : "#f1f5f9",
            borderBottom: "1px solid rgba(99,102,241,0.15)", flexShrink: 0,
            position: "relative",
          }}
        >
          <div style={{
            position: "absolute", top: 0, left: 12, right: 12, height: 1,
            background: "linear-gradient(90deg, transparent, rgba(99,102,241,0.25), transparent)",
            pointerEvents: "none",
          }} />
          <span style={{ fontSize: 11, color: isDark ? "#94a3b8" : "#64748b", fontWeight: 600 }}>{"</>"}</span>
          <div ref={langRef} style={{ position: "relative", display: "inline-flex", pointerEvents: "auto" }}>
            <button
              onClick={() => setLangOpen(p => !p)}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                fontSize: 11, fontWeight: 500,
                padding: "3px 24px 3px 10px", borderRadius: 7,
                background: isDark ? "rgba(30,41,59,0.55)" : "rgba(0,0,0,0.04)",
                color: isDark ? "#e2e8f0" : "#1e293b",
                border: isDark ? "1px solid rgba(99,102,241,0.18)" : "1px solid rgba(100,116,139,0.18)",
                cursor: "pointer", outline: "none",
                fontFamily: "inherit", lineHeight: "18px",
                transition: "all 0.15s",
                position: "relative",
              }}
            >
              {shapeLang}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={isDark ? "#94a3b8" : "#64748b"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", right: 8, top: "50%", marginTop: -5, pointerEvents: "none" }}>
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {langOpen && (
              <div style={{
                position: "absolute", top: "calc(100% + 4px)", left: 0, minWidth: "100%",
                background: isDark ? "rgba(10,14,26,0.97)" : "rgba(255,255,255,0.97)",
                border: isDark ? "1px solid rgba(99,102,241,0.2)" : "1px solid rgba(100,116,139,0.2)",
                borderRadius: 8,
                backdropFilter: "blur(24px)",
                boxShadow: isDark ? "0 4px 20px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.08)" : "0 4px 20px rgba(0,0,0,0.1), 0 0 0 1px rgba(100,116,139,0.1)",
                padding: 3, zIndex: 9999,
                pointerEvents: "auto",
                animation: "none",
              }}>
                {LANG_OPTIONS.map(l => (
                  <button
                    key={l}
                    onClick={() => handleLangChange(l)}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      display: "block", width: "100%",
                      fontSize: 11, fontWeight: l === shapeLang ? 600 : 400,
                      padding: "4px 10px", borderRadius: 5,
                      background: l === shapeLang
                        ? (isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)")
                        : "transparent",
                      color: isDark ? (l === shapeLang ? "#a5b4fc" : "#cbd5e1") : (l === shapeLang ? "#6366f1" : "#334155"),
                      border: "none", textAlign: "left", cursor: "pointer",
                      outline: "none", fontFamily: "inherit", lineHeight: "18px",
                      transition: "all 0.12s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={e => { if (l !== shapeLang) { e.currentTarget.style.background = isDark ? "rgba(30,41,59,0.6)" : "rgba(0,0,0,0.04)"; e.currentTarget.style.color = isDark ? "#e2e8f0" : "#1e293b"; }}}
                    onMouseLeave={e => { if (l !== shapeLang) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = isDark ? "#cbd5e1" : "#334155"; }}}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div style={{ flex: 1, position: "relative", minHeight: 0 }}>
          <div ref={editorRef} style={{ position: "absolute", inset: 0 }} />
        </div>
      </div>
    </HTMLContainer>
  );
}

const codeBlockShapeProps = {
  w: T.nonZeroNumber,
  h: T.nonZeroNumber,
  code: T.string,
  language: T.string,
};

export class CodeBlockShapeUtil extends BaseBoxShapeUtil {
  static type = "code-block";
  static props = codeBlockShapeProps;

  getDefaultProps() {
    return { w: 420, h: 320, code: DEFAULT_CODE, language: "Javascript" };
  }

  canEdit() { return true; }

  component(shape) {
    return <CodeBlockComponent shape={shape} />;
  }

  getIndicatorPath(shape) {
    const { w, h } = shape.props;
    const path = new Path2D();
    path.roundRect(0, 0, w, h, 12);
    return path;
  }

  toSvg(shape) {
    const { w, h, code, language } = shape.props;
    const escaped = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return (
      <foreignObject x={0} y={0} width={w} height={h}>
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          style={{
            width: "100%", height: "100%", borderRadius: 12, overflow: "hidden",
            background: "#1e1e2e", border: "1px solid rgba(100,116,139,0.3)",
            display: "flex", flexDirection: "column", fontFamily: "monospace",
            fontSize: 12, color: "#e2e8f0", boxSizing: "border-box",
          }}
        >
          <div
            style={{
              padding: "4px 10px", fontSize: 11, fontWeight: 600,
              background: "rgba(255,255,255,0.06)", color: "#94a3b8",
              borderBottom: "1px solid rgba(100,116,139,0.15)",
            }}
          >
            {`</> ${language}`}
          </div>
          <pre style={{ flex: 1, margin: 0, padding: "8px 12px", whiteSpace: "pre-wrap" }}>
            <code>{escaped}</code>
          </pre>
        </div>
      </foreignObject>
    );
  }
}