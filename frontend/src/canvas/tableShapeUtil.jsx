/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  useEditor,
  useValue,
  useIsEditing,
  T,
} from "@tldraw/editor";

const DEFAULT_COL_WIDTH = 120;
const DEFAULT_ROW_HEIGHT = 32;
const MIN_COL_WIDTH = 40;
const MIN_ROW_HEIGHT = 24;
const DEFAULT_ROWS = 5;
const DEFAULT_COLS = 3;

const tableShapeProps = {
  w: T.nonZeroNumber,
  h: T.nonZeroNumber,
  rows: T.number,
  cols: T.number,
  cellData: T.string,
  colWidths: T.string,
  rowHeights: T.string,
};

function parseJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

function normalizeCellData(data, rows, cols) {
  const result = { ...(typeof data === "string" ? parseJson(data, {}) : data) };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (!result[`${r}_${c}`]) result[`${r}_${c}`] = "";
  return JSON.stringify(result);
}

function TableShapeComponent({ shape }) {
  const editor = useEditor();
  const isEditing = useIsEditing(shape.id);
  const isSelected = useValue("isSelected", () => editor.getSelectedShapeIds().includes(shape.id), [editor]);
  const rows = shape.props.rows;
  const cols = shape.props.cols;
  const colWidths = useMemo(() => parseJson(shape.props.colWidths, []), [shape.props.colWidths]);
  const rowHeights = useMemo(() => parseJson(shape.props.rowHeights, []), [shape.props.rowHeights]);
  const cellData = useMemo(() => parseJson(shape.props.cellData, {}), [shape.props.cellData]);

  const updateShape = useCallback((props) => {
    editor.updateShape({ id: shape.id, type: "table", props });
  }, [editor, shape.id]);

  const syncToYMap = useCallback(() => {
    const yMap = window.__activeRecordsMap;
    if (!yMap) return;
    const updated = editor.getShape(shape.id);
    if (updated) {
      window.__suppressYMapObserve = true;
      try { yMap.set(shape.id, JSON.stringify(updated)); } finally { window.__suppressYMapObserve = false; }
    }
  }, [editor, shape.id]);

  const cellRefs = useRef({});
  const cellInputsRef = useRef({});
  const pendingCellDataRef = useRef({ ...cellData });
  const prevCellDataRef = useRef(cellData);

  useEffect(() => {
    const prev = prevCellDataRef.current;
    const curr = cellData;
    for (const key in curr) {
      if (pendingCellDataRef.current[key] === undefined || pendingCellDataRef.current[key] === prev[key]) {
        pendingCellDataRef.current[key] = curr[key];
      }
    }
    prevCellDataRef.current = curr;
  }, [cellData]);

  const syncCellToYMap = useCallback((r, c, value) => {
    const yMap = window.__activeRecordsMap;
    if (!yMap) return;
    pendingCellDataRef.current[`${r}_${c}`] = value;
    const currentShape = editor.getShape(shape.id);
    if (!currentShape) return;
    const base = parseJson(currentShape.props.cellData, {});
    const merged = { ...base, ...pendingCellDataRef.current };
    const normalized = normalizeCellData(merged, rows, cols);
    window.__suppressYMapObserve = true;
    try { yMap.set(shape.id, JSON.stringify({ ...currentShape, props: { ...currentShape.props, cellData: normalized } })); } finally { window.__suppressYMapObserve = false; }
    window.__tableCellData = window.__tableCellData || {};
    window.__tableCellData[shape.id] = normalized;
  }, [rows, cols, editor, shape.id]);

  const handleCellBlur = useCallback((r, c, e) => {
    const value = cellInputsRef.current?.[`${r}_${c}`] ?? e.currentTarget.textContent ?? "";
    delete cellInputsRef.current[`${r}_${c}`];
    pendingCellDataRef.current[`${r}_${c}`] = value;
    const currentShape = editor.getShape(shape.id);
    const base = currentShape ? parseJson(currentShape.props.cellData, {}) : {};
    const merged = { ...base, ...pendingCellDataRef.current };
    const normalized = normalizeCellData(merged, rows, cols);
    updateShape({ cellData: normalized });
    syncToYMap();
    window.__tableCellData = window.__tableCellData || {};
    window.__tableCellData[shape.id] = normalized;
  }, [rows, cols, updateShape, syncToYMap, editor, shape.id]);

  const handleCellKeyDown = useCallback((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.currentTarget.blur();
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const cell = e.currentTarget.closest("td,th");
      if (!cell) return;
      const tds = Array.from(cell.closest("tr").children);
      const idx = tds.indexOf(cell);
      const row = cell.closest("tr");
      const dir = e.shiftKey ? -1 : 1;
      const nextRow = dir === 1 ? row.nextElementSibling : row.previousElementSibling;
      if (nextRow) {
        const nextCell = nextRow.children[idx + (dir === 1 ? 0 : 0)];
        if (nextCell) nextCell.querySelector("[contenteditable]")?.focus();
      }
    }
  }, []);

  const startColResize = useCallback((colIndex, e) => {
    e.preventDefault();
    const startX = e.clientX;
    const initialWidths = [...colWidths];
    const totalW = colWidths.reduce((a, b) => a + b, 0);

    const handlePointerMove = (ev) => {
      const dx = ev.clientX - startX;
      const newWidth = Math.max(MIN_COL_WIDTH, initialWidths[colIndex] + dx);
      const newWidths = [...initialWidths];
      newWidths[colIndex] = newWidth;
      const newTotal = newWidths.reduce((a, b) => a + b, 0);
      if (colIndex + 1 < cols) {
        const adjusted = initialWidths[colIndex + 1] - (newTotal - totalW);
        newWidths[colIndex + 1] = Math.max(MIN_COL_WIDTH, adjusted);
      }
      updateShape({ colWidths: JSON.stringify(newWidths), w: newWidths.reduce((a, b) => a + b, 0) });
      syncToYMap();
    };

    const handlePointerUp = () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  }, [colWidths, cols, updateShape, syncToYMap]);

  const startRowResize = useCallback((rowIndex, e) => {
    e.preventDefault();
    const startY = e.clientY;
    const initialHeights = [...rowHeights];
    const totalH = rowHeights.reduce((a, b) => a + b, 0);

    const handlePointerMove = (ev) => {
      const dy = ev.clientY - startY;
      const newHeight = Math.max(MIN_ROW_HEIGHT, initialHeights[rowIndex] + dy);
      const newHeights = [...initialHeights];
      newHeights[rowIndex] = newHeight;
      const newTotal = newHeights.reduce((a, b) => a + b, 0);
      if (rowIndex + 1 < rows) {
        const adjusted = initialHeights[rowIndex + 1] - (newTotal - totalH);
        newHeights[rowIndex + 1] = Math.max(MIN_ROW_HEIGHT, adjusted);
      }
      updateShape({ rowHeights: JSON.stringify(newHeights), h: newHeights.reduce((a, b) => a + b, 0) });
      syncToYMap();
    };

    const handlePointerUp = () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  }, [rowHeights, rows, updateShape, syncToYMap]);

  const addRow = useCallback(() => {
    const newHeights = [...rowHeights, DEFAULT_ROW_HEIGHT];
    const newRows = rows + 1;
    const newData = {};
    for (let c = 0; c < cols; c++) newData[`${rows}_${c}`] = "";
    const currentShape = editor.getShape(shape.id);
    const storeData = currentShape ? parseJson(currentShape.props.cellData, {}) : {};
    const latestData = { ...storeData, ...pendingCellDataRef.current };
    updateShape({
      rows: newRows,
      rowHeights: JSON.stringify(newHeights),
      cellData: normalizeCellData({ ...latestData, ...newData }, newRows, cols),
      h: newHeights.reduce((a, b) => a + b, 0),
    });
    syncToYMap();
  }, [rowHeights, rows, cols, updateShape, syncToYMap, editor, shape.id]);

  const addCol = useCallback(() => {
    const newWidths = [...colWidths, DEFAULT_COL_WIDTH];
    const newCols = cols + 1;
    const newData = {};
    for (let r = 0; r < rows; r++) newData[`${r}_${cols}`] = "";
    const currentShape = editor.getShape(shape.id);
    const storeData = currentShape ? parseJson(currentShape.props.cellData, {}) : {};
    const latestData = { ...storeData, ...pendingCellDataRef.current };
    updateShape({
      cols: newCols,
      colWidths: JSON.stringify(newWidths),
      cellData: normalizeCellData({ ...latestData, ...newData }, rows, newCols),
      w: newWidths.reduce((a, b) => a + b, 0),
    });
    syncToYMap();
  }, [colWidths, rows, cols, updateShape, syncToYMap, editor, shape.id]);

  const deleteRow = useCallback((r) => {
    if (rows <= 1) return;
    const newHeights = rowHeights.filter((_, i) => i !== r);
    const currentShape = editor.getShape(shape.id);
    const storeData = currentShape ? parseJson(currentShape.props.cellData, {}) : {};
    const latestData = { ...storeData, ...pendingCellDataRef.current };
    const newData = {};
    let dr = 0;
    for (let i = 0; i < rows; i++) {
      if (i === r) { dr = -1; continue; }
      for (let c = 0; c < cols; c++) newData[`${i + dr}_${c}`] = latestData[`${i}_${c}`] || "";
    }
    updateShape({
      rows: rows - 1,
      rowHeights: JSON.stringify(newHeights),
      cellData: JSON.stringify(newData),
      h: newHeights.reduce((a, b) => a + b, 0),
    });
    syncToYMap();
  }, [rows, cols, rowHeights, updateShape, syncToYMap, editor, shape.id]);

  const deleteCol = useCallback((c) => {
    if (cols <= 1) return;
    const newWidths = colWidths.filter((_, i) => i !== c);
    const currentShape = editor.getShape(shape.id);
    const storeData = currentShape ? parseJson(currentShape.props.cellData, {}) : {};
    const latestData = { ...storeData, ...pendingCellDataRef.current };
    const newData = {};
    for (let r = 0; r < rows; r++) {
      let dc = 0;
      for (let i = 0; i < cols; i++) {
        if (i === c) { dc = -1; continue; }
        newData[`${r}_${i + dc}`] = latestData[`${r}_${i}`] || "";
      }
    }
    updateShape({
      cols: cols - 1,
      colWidths: JSON.stringify(newWidths),
      cellData: JSON.stringify(newData),
      w: newWidths.reduce((a, b) => a + b, 0),
    });
    syncToYMap();
  }, [rows, cols, colWidths, updateShape, syncToYMap, editor, shape.id]);

  const [hoveredRow, setHoveredRow] = useState(null);
  const [hoveredCol, setHoveredCol] = useState(null);

  const rowBoundaries = useMemo(() => {
    const boundaries = [];
    let acc = 0;
    for (let r = 0; r < rows - 1; r++) {
      acc += rowHeights[r] || DEFAULT_ROW_HEIGHT;
      boundaries.push(acc);
    }
    return boundaries;
  }, [rowHeights, rows]);

  const sharedCellProps = {
    borderRight: "1px solid rgba(100,116,139,0.2)",
    borderBottom: "1px solid rgba(100,116,139,0.2)",
    padding: 0,
    verticalAlign: "middle",
    position: "relative",
    boxSizing: "border-box",
  };

  const renderCell = (r, c) => {
    const CellTag = r === 0 ? "th" : "td";
    return (
      <CellTag key={c}
        style={{
          ...sharedCellProps,
          background: r === 0 ? "rgba(99,102,241,0.08)" : (r % 2 === 0 ? "rgba(0,0,0,0.02)" : "transparent"),
          fontWeight: r === 0 ? 600 : 400,
          width: colWidths[c] || DEFAULT_COL_WIDTH,
          height: rowHeights[r] || DEFAULT_ROW_HEIGHT,
        }}
        onMouseEnter={() => setHoveredCol(c)}
        onMouseLeave={() => setHoveredCol(null)}>
        <div
          contentEditable={isEditing}
          suppressContentEditableWarning
          ref={(el) => {
            if (el && document.activeElement !== el && el.textContent !== (cellData[`${r}_${c}`] || "")) {
              el.textContent = cellData[`${r}_${c}`] || "";
            }
          }}
          onInput={(e) => {
            const val = e.currentTarget.textContent || "";
            cellInputsRef.current[`${r}_${c}`] = val;
            syncCellToYMap(r, c, val);
          }}
          onBlur={(e) => handleCellBlur(r, c, e)}
          onKeyDown={handleCellKeyDown}
          style={{
            width: "100%", height: "100%",
            padding: "4px 8px", fontSize: 12,
            fontFamily: "'Inter','Segoe UI',sans-serif",
            color: "#1e293b", outline: "none",
            whiteSpace: "nowrap", overflow: "hidden",
            textOverflow: "ellipsis",
            cursor: isEditing ? "text" : "default",
            boxSizing: "border-box",
            display: "flex", alignItems: "center",
          }}
        >
          {cellData[`${r}_${c}`] || ""}
        </div>
        {isEditing && r === 0 && hoveredCol === c && cols > 1 && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => deleteCol(c)}
            style={{
              position: "absolute", top: 0, right: 0, width: 16, height: 16,
              border: "none", background: "rgba(239,68,68,0.9)",
              color: "#fff", fontSize: 11, lineHeight: "16px", textAlign: "center",
              cursor: "pointer", padding: 0, zIndex: 5,
              display: "flex", alignItems: "center", justifyContent: "center",
              borderRadius: "0 0 0 4px",
            }}
          >×</button>
        )}
        {isEditing && c === 0 && hoveredRow === r && r > 0 && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => deleteRow(r)}
            style={{
              position: "absolute", left: 0, top: 0, width: 16, height: 16,
              border: "none", background: "rgba(239,68,68,0.9)",
              color: "#fff", fontSize: 11, lineHeight: "16px", textAlign: "center",
              cursor: "pointer", padding: 0, zIndex: 5,
              display: "flex", alignItems: "center", justifyContent: "center",
              borderRadius: "0 0 4px 0",
            }}
          >×</button>
        )}
        {isEditing && c < cols - 1 && (
          <div
            onPointerDown={(e) => startColResize(c, e)}
            style={{
              position: "absolute", right: -2, top: 0, width: 4, height: "100%",
              cursor: "col-resize", zIndex: 3,
              background: "rgba(0,0,0,0.08)",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.25)"}
            onMouseLeave={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.08)"}
          />
        )}
      </CellTag>
    );
  };

  return (
    <HTMLContainer>
      <div
        style={{
          width: "100%", height: "100%", borderRadius: 8,
          overflow: "hidden",
          border: isSelected ? "2px solid #6366f1" : "1px solid rgba(100,116,139,0.25)",
          background: "#ffffff", display: "flex", flexDirection: "column", position: "relative",
          boxSizing: "border-box",
          pointerEvents: isEditing ? "auto" : "none",
          boxShadow: isSelected ? "0 0 0 1px rgba(99,102,241,0.15)" : "none",
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div style={{ flex: 1, overflow: "auto", minHeight: 0 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
            <thead>
              <tr style={{ height: rowHeights[0] || DEFAULT_ROW_HEIGHT }}
                onMouseEnter={() => setHoveredRow(0)}
                onMouseLeave={() => setHoveredRow(null)}>
                {Array.from({ length: cols }, (_, c) => renderCell(0, c))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows - 1 }, (_, i) => {
                const r = i + 1;
                return (
                  <tr key={r} style={{ height: rowHeights[r] || DEFAULT_ROW_HEIGHT }}
                    onMouseEnter={() => setHoveredRow(r)}
                    onMouseLeave={() => setHoveredRow(null)}>
                    {Array.from({ length: cols }, (_, c) => renderCell(r, c))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {isEditing && (
          <div style={{ display: "flex", flexShrink: 0, borderTop: "1px dashed rgba(100,116,139,0.2)" }}>
            <div
              onPointerDown={(e) => { e.stopPropagation(); addRow(); }}
              style={{
                flex: 1, height: 20, display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer",
                color: "#6366f1", fontSize: 12, fontWeight: 600,
                background: "rgba(99,102,241,0.04)",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "rgba(99,102,241,0.1)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "rgba(99,102,241,0.04)"}
            >+ Row</div>
            <div
              onPointerDown={(e) => { e.stopPropagation(); addCol(); }}
              style={{
                flex: 1, height: 20, display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer",
                color: "#6366f1", fontSize: 12, fontWeight: 600,
                background: "rgba(99,102,241,0.04)",
                borderLeft: "1px dashed rgba(100,116,139,0.2)",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "rgba(99,102,241,0.1)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "rgba(99,102,241,0.04)"}
            >+ Column</div>
          </div>
        )}
        {isEditing && rowBoundaries.map((y, i) => (
          <div key={`r-${i}`}
            onPointerDown={(e) => startRowResize(i, e)}
            style={{
              position: "absolute", left: 0, top: y - 2, width: "100%", height: 4,
              cursor: "row-resize", zIndex: 3,
              background: "rgba(0,0,0,0.08)",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.25)"}
            onMouseLeave={(e) => e.currentTarget.style.background = "rgba(0,0,0,0.08)"}
          />
        ))}
      </div>
    </HTMLContainer>
  );
}

export class TableShapeUtil extends BaseBoxShapeUtil {
  static type = "table";
  static props = tableShapeProps;

  getDefaultProps() {
    const colWidths = makeDefaultColWidths(DEFAULT_COLS);
    const rowHeights = makeDefaultRowHeights(DEFAULT_ROWS);
    return {
      w: DEFAULT_COLS * DEFAULT_COL_WIDTH,
      h: DEFAULT_ROWS * DEFAULT_ROW_HEIGHT,
      rows: DEFAULT_ROWS,
      cols: DEFAULT_COLS,
      cellData: normalizeCellData({}, DEFAULT_ROWS, DEFAULT_COLS),
      colWidths,
      rowHeights,
    };
  }

  canEdit() { return true; }

  onEditEnd(shape) {
    const pending = window.__tableCellData?.[shape.id];
    if (!pending) return;
    const yMap = window.__activeRecordsMap;
    if (yMap) {
      const current = this.editor.getShape(shape.id);
      if (current) {
        this.editor.updateShape({ id: shape.id, type: "table", props: { cellData: pending } });
        yMap.set(shape.id, JSON.stringify({ ...current, props: { ...current.props, cellData: pending } }));
      }
    }
    delete window.__tableCellData[shape.id];
  }

  onResize(shape, info) {
    const { initialShape, scaleX, scaleY } = info;
    const oldCw = parseJson(initialShape.props.colWidths, []);
    const oldRh = parseJson(initialShape.props.rowHeights, []);
    const newCw = oldCw.map(w => Math.max(MIN_COL_WIDTH, Math.round(w * scaleX)));
    const newRh = oldRh.map(h => Math.max(MIN_ROW_HEIGHT, Math.round(h * scaleY)));
    const newW = newCw.reduce((a, b) => a + b, 0);
    const newH = newRh.reduce((a, b) => a + b, 0);
    return {
      ...shape,
      x: scaleX < 0 ? shape.x + shape.props.w - newW : shape.x,
      y: scaleY < 0 ? shape.y + shape.props.h - newH : shape.y,
      props: { ...shape.props, w: newW, h: newH, colWidths: JSON.stringify(newCw), rowHeights: JSON.stringify(newRh) },
    };
  }

  component(shape) {
    return <TableShapeComponent shape={shape} />;
  }

  getIndicatorPath(shape) {
    const { w, h } = shape.props;
    const path = new Path2D();
    path.roundRect(0, 0, w, h, 8);
    return path;
  }

  toSvg(shape) {
    const { w, h, rows, cols, cellData: cd, colWidths: cw, rowHeights: rh } = shape.props;
    const data = parseJson(cd, {});
    const widths = parseJson(cw, []);
    const heights = parseJson(rh, []);

    const esc = (s) => {
      if (typeof s !== "string") return "";
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    };

    let tableHtml = "";
    for (let r = 0; r < rows; r++) {
      tableHtml += "<tr>";
      for (let c = 0; c < cols; c++) {
        const tag = r === 0 ? "th" : "td";
        const bg = r === 0 ? "rgba(99,102,241,0.08)" : (r % 2 === 0 ? "rgba(0,0,0,0.02)" : "transparent");
        tableHtml += `<${tag} style="border:1px solid rgba(100,116,139,0.2);padding:4px 8px;font-size:12px;font-family:sans-serif;background:${bg}">${esc(data[`${r}_${c}`] || "")}</${tag}>`;
      }
      tableHtml += "</tr>";
    }

    return (
      <foreignObject x={0} y={0} width={w} height={h}>
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          style={{
            width: "100%", height: "100%", borderRadius: 8, overflow: "hidden",
            background: "#fff", border: "1px solid rgba(100,116,139,0.25)",
            boxSizing: "border-box",
          }}
        >
          <table
            style={{
              width: "100%", height: "100%", borderCollapse: "collapse",
              tableLayout: "fixed",
            }}
            dangerouslySetInnerHTML={{ __html: tableHtml }}
          />
        </div>
      </foreignObject>
    );
  }
}

function makeDefaultColWidths(cols) {
  return JSON.stringify(Array.from({ length: cols }, () => DEFAULT_COL_WIDTH));
}

function makeDefaultRowHeights(rows) {
  return JSON.stringify(Array.from({ length: rows }, () => DEFAULT_ROW_HEIGHT));
}
