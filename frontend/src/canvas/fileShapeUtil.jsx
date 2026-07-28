import {
  BaseBoxShapeUtil,
  HTMLContainer,
  useEditor,
  T,
  createShapeId,
} from "@tldraw/editor";

const formatSize = (bytes) => {
  if (!bytes || bytes < 1) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
};

const getFileColor = (mimeType) => {
  if (mimeType?.startsWith("application/pdf")) return "#ef4444";
  if (mimeType?.startsWith("application/zip") || mimeType?.startsWith("application/x-rar") || mimeType?.startsWith("application/gzip") || mimeType?.startsWith("application/x-7z")) return "#f59e0b";
  if (mimeType?.startsWith("text/")) return "#3b82f6";
  if (mimeType?.includes("word") || mimeType?.includes("document")) return "#2563eb";
  if (mimeType?.includes("sheet") || mimeType?.includes("excel") || mimeType?.includes("spreadsheet")) return "#22c55e";
  if (mimeType?.includes("presentation") || mimeType?.includes("powerpoint") || mimeType?.includes("slides")) return "#ef4444";
  if (mimeType?.startsWith("audio/")) return "#a855f7";
  return "#94a3b8";
};

function FileShapeComponent({ shape }) {
  const editor = useEditor();
  const asset = shape.props.assetId ? editor.getAsset(shape.props.assetId) : null;
  const src = asset?.props?.src;
  const name = asset?.props?.name || "Unknown file";
  const size = asset?.props?.size;
  const mimeType = asset?.props?.mimeType;
  const color = getFileColor(mimeType);

  return (
    <HTMLContainer>
      <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 bg-(--ax-surface)/90 rounded-xl border border-(--ax-border-strong) cursor-pointer select-none overflow-hidden box-border">
        <svg
          viewBox="0 0 24 24"
          className="w-9 h-9 shrink-0"
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <div className="text-[11px] text-(--ax-text-primary) text-center font-medium leading-[1.3] overflow-hidden text-ellipsis whitespace-nowrap max-w-full">
          {name}
        </div>
        {!!size && (
          <div className="text-[10px] text-(--ax-text-tertiary)">
            {formatSize(size)}
          </div>
        )}
      </div>
    </HTMLContainer>
  );
}

const fileShapeProps = {
  w: T.nonZeroNumber,
  h: T.nonZeroNumber,
  assetId: T.string.nullable(),
};

export class FileShapeUtil extends BaseBoxShapeUtil {
  static type = "file";
  static props = fileShapeProps;
  static handledAssetTypes = ["file"];

  getDefaultProps() {
    return { w: 200, h: 200, assetId: null };
  }

  onDoubleClick(shape) {
    const asset = shape.props.assetId ? this.editor.getAsset(shape.props.assetId) : null;
    if (!asset?.props?.src) return;
    const { src, name: fileName } = asset.props;
    const a = document.createElement("a");
    a.href = src;
    a.download = fileName || "file";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  component(shape) {
    return <FileShapeComponent shape={shape} />;
  }

  getIndicatorPath(shape) {
    const { w, h } = shape.props;
    const path = new Path2D();
    path.rect(0, 0, w, h);
    return path;
  }

  toSvg(shape, ctx) {
    const asset = shape.props.assetId ? this.editor.getAsset(shape.props.assetId) : null;
    if (!asset) return null;
    const { w, h } = shape.props;
    const name = asset.props.name || "File";
    return (
      <foreignObject x={0} y={0} width={w} height={h}>
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          className="w-full h-full flex flex-col items-center justify-center p-4 bg-(--ax-surface)/90 rounded-xl border border-(--ax-border-strong) font-sans text-(--ax-text-primary) text-[11px] overflow-hidden box-border"
        >
          {name}
        </div>
      </foreignObject>
    );
  }

  createShapeForAsset(asset, position) {
    return {
      id: createShapeId(),
      type: "file",
      props: {
        w: 200,
        h: 200,
        assetId: asset.id,
      },
      x: position.x,
      y: position.y,
    };
  }
}