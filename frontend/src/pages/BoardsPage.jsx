import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetUser } from "../hooks/useGetUser.js";
import { useSocket } from "../hooks/useSocket.js";
import {
  getBoardsByChat,
  createBoard,
  deleteBoard,
} from "../lib/boardApi.js";
import {
  ChevronLeft,
  Plus,
  Trash2,
  X,
  Loader2,
  LayoutTemplate,
  Sparkles,
  MousePointer2,
  Layers,
  Shapes,
  Maximize2,
  Activity,
  Globe,
  FileText,
  Presentation as PresentationIcon,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";

// 5 MAXIMALLY DISTINCT THEMES IN EXACT DEMANDED REPEATING ORDER
const CARD_THEMES = [
  {
    name: "Matrix Emerald/Green",
    bg: "from-emerald-500/5 via-teal-500/2 to-transparent",
    border: "hover:border-emerald-500/40 group-hover:bg-emerald-500/20",
    glow: "shadow-emerald-500/10",
    text: "text-emerald-400",
    darkScale: 3,
    graphic: (
      <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none mix-blend-screen overflow-hidden">
        <div className="absolute bottom-2 left-4 w-7 h-7 rounded-full bg-emerald-400/20 blur-sm" />
        <div className="absolute top-2 right-8 w-12 h-12 rounded-xl border border-teal-500/30 rotate-45 flex items-center justify-center">
          <div className="w-5 h-5 border border-emerald-400/40 rounded-lg" />
        </div>
        <Activity className="absolute bottom-3 right-6 w-5 h-5 text-emerald-400 transform group-hover:scale-110 transition-transform" />
      </div>
    )
  },
  {
    name: "Neon Pink/Purple",
    bg: "from-pink-500/5 via-purple-500/2 to-transparent",
    border: "hover:border-pink-500/40 group-hover:bg-pink-500/20",
    glow: "shadow-pink-500/10",
    text: "text-pink-400",
    darkScale: 3,
    graphic: (
      <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none mix-blend-screen overflow-hidden">
        <div className="absolute top-2 left-4 w-10 h-10 rounded-full border border-pink-400 animate-[pulse_3s_infinite]" />
        <div className="absolute bottom-3 right-6 w-16 h-8 rounded-lg border border-purple-400 rotate-12" />
        <MousePointer2 className="absolute top-1/2 left-1/3 w-5 h-5 text-pink-400 -rotate-12 transform group-hover:translate-x-4 group-hover:-translate-y-2 transition-transform duration-700" />
      </div>
    )
  },
  {
    name: "Bright Light Cyan",
    bg: "from-cyan-300/10 via-sky-300/5 to-transparent",
    border: "hover:border-cyan-300/50 group-hover:bg-cyan-300/20",
    glow: "shadow-cyan-300/20",
    text: "text-cyan-200",
    darkScale: 1,
    graphic: (
      <div className="absolute inset-0 opacity-30 group-hover:opacity-60 transition-opacity duration-500 pointer-events-none mix-blend-screen overflow-hidden">
        <div className="absolute inset-x-6 top-3 h-px bg-linear-to-r from-transparent via-cyan-200 to-transparent" />
        <div className="absolute left-6 top-6 w-14 h-7 rounded-md border border-cyan-300 -rotate-6" />
        <Shapes className="absolute bottom-2 right-4 w-5 h-5 text-cyan-200 opacity-80 transform group-hover:rotate-45 transition-transform duration-1000" />
      </div>
    )
  },
  {
    name: "Amber Gold/Yellow",
    bg: "from-amber-500/5 via-orange-500/2 to-transparent",
    border: "hover:border-amber-500/40 group-hover:bg-amber-500/20",
    glow: "shadow-amber-500/10",
    text: "text-amber-400",
    darkScale: 3,
    graphic: (
      <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none mix-blend-screen overflow-hidden">
        <div className="absolute top-3 left-6 w-16 h-0.5 bg-amber-400/40 rounded rotate-12" />
        <div className="absolute top-6 left-12 w-14 h-0.5 bg-orange-400/30 rounded rotate-12" />
        <Layers className="absolute bottom-2 right-6 w-5 h-5 text-amber-400 transform group-hover:-translate-y-1 transition-transform duration-500" />
      </div>
    )
  },
  {
    name: "Electric Violet",
    bg: "from-violet-500/5 via-purple-500/2 to-transparent",
    border: "hover:border-violet-500/40 group-hover:bg-violet-500/20",
    glow: "shadow-violet-500/10",
    text: "text-violet-400",
    darkScale: 3,
    graphic: (
      <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none mix-blend-screen overflow-hidden">
        <div className="absolute top-2 left-4 w-10 h-10 rounded-full border border-violet-400 animate-[pulse_3s_infinite]" />
        <div className="absolute bottom-3 right-6 w-16 h-8 rounded-lg border border-purple-400 rotate-12" />
        <Globe className="absolute top-1/2 left-1/3 w-5 h-5 text-violet-400 transform group-hover:rotate-180 transition-transform duration-1000" />
      </div>
    )
  }
];

const TAILWIND_RGB = {
  'emerald-500': '16 185 129', 'teal-500': '20 184 166',
  'pink-500': '236 72 153', 'purple-500': '168 85 247',
  'cyan-300': '103 232 249', 'sky-300': '125 211 252',
  'amber-500': '245 158 11', 'orange-500': '249 115 22',
  'violet-500': '139 92 246',
};

const cardGradientStyle = (bg, themeMode, darkScale = 1) => {
  const parts = bg.split(' ');
  const stops = [];
  let fromParts = [], viaParts = [];
  const isLightOrEyeshield = themeMode === 'light' || themeMode === 'eyeshield';
  for (const p of parts) {
    if (p.startsWith('from-')) fromParts = p.replace('from-', '').split('/');
    else if (p.startsWith('via-')) viaParts = p.replace('via-', '').split('/');
  }
  const scale = isLightOrEyeshield ? 3 : darkScale;
  if (fromParts[0] !== 'transparent' && TAILWIND_RGB[fromParts[0]]) {
    const op = Math.min(parseInt(fromParts[1] || '5') * scale / 100, 0.3);
    stops.push(`rgb(${TAILWIND_RGB[fromParts[0]]} / ${op})`);
  }
  if (viaParts[0] !== 'transparent' && TAILWIND_RGB[viaParts[0]]) {
    const op = Math.min(parseInt(viaParts[1] || '2') * scale / 100, 0.3);
    stops.push(`rgb(${TAILWIND_RGB[viaParts[0]]} / ${op})`);
  }
  stops.push('transparent');
  return { background: `linear-gradient(to bottom right, ${stops.join(', ')})` };
};

const BoardCard = ({ board, currentUser, onDelete, index }) => {
  const isOwner = board.owner?._id === currentUser?._id;
  const { theme: themeMode } = useTheme();
  const themeIndex = index % CARD_THEMES.length;
  const theme = CARD_THEMES[themeIndex];

  const formatDate = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className={`group relative bg-surface/40 backdrop-blur-sm border border-border/80 ${theme.border} rounded-xl p-4 transition-all duration-500 hover:-translate-y-1 shadow-md`} style={cardGradientStyle(theme.bg, themeMode, theme.darkScale)}>
      <Link to={`/discussions/${board.chatId}/boards/${board._id}`} className="block relative z-10">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-bg/60 border border-border flex items-center justify-center shrink-0 transition-all duration-500 group-hover:scale-105 group-hover:border-border-strong">
            <LayoutTemplate className={`w-4 h-4 ${theme.text} transition-transform duration-500 group-hover:rotate-6`} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-text-primary text-sm tracking-tight truncate group-hover:text-[var(--ax-text-primary)] transition-colors">
              {board.name}
            </h3>
            <p className="text-[10px] text-text-tertiary font-medium tracking-wide mt-0.5 opacity-60">
              {formatDate(board.updatedAt)}
            </p>
            {board.owner && (
              <div className="flex items-center gap-1.5 mt-1.5">
                <div className="w-3 h-3 rounded-full bg-surface-hover border border-border-strong flex items-center justify-center text-[7px] text-text-tertiary font-bold uppercase">
                  {board.owner.username?.slice(0, 1)}
                </div>
                <p className="text-[10px] text-text-tertiary font-medium truncate">
                  by <span className="text-text-secondary group-hover:text-[var(--ax-text-primary)] transition-colors">{board.owner.username}</span>
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 h-20 bg-bg/50 rounded-lg border border-bg relative overflow-hidden flex items-center justify-center transition-all duration-500 group-hover:bg-bg/80 group-hover:border-border">
          {theme.graphic}
          <Maximize2 className="w-3.5 h-3.5 text-text-tertiary opacity-0 scale-70 group-hover:opacity-100 group-hover:scale-100 absolute top-2 right-2 transition-all duration-500 pointer-events-none" />
          <div className="absolute inset-0 bg-radial-grid opacity-20 pointer-events-none" />
        </div>
      </Link>

      {isOwner && (
        <div className="absolute top-3 right-3 z-20 opacity-0 translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(board._id, board.name); }}
            className="p-1.5 bg-bg/80 hover:bg-danger-500/20 border border-border/80 hover:border-danger-500/30 rounded-lg text-text-tertiary hover:text-danger-400 shadow-md transition-all duration-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const BoardsPage = ({ onClose }) => {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { authUser } = useGetUser();
  const queryClient = useQueryClient();
  const [newBoardName, setNewBoardName] = useState("");
  const [newBoardType, setNewBoardType] = useState("canvas");
  const [isCreating, setIsCreating] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const socket = useSocket();

  useEffect(() => {
    if (!socket || !chatId) return;
    const handleDeleted = ({ boardId, chatId: deletedChatId }) => {
      if (!deletedChatId) return;
      if (deletedChatId !== chatId) return;
      queryClient.setQueryData(["boards", chatId], (old) => {
        if (!old?.data?.boards) return old;
        return {
          ...old,
          data: { ...old.data, boards: old.data.boards.filter(b => b._id !== boardId) },
        };
      });
      queryClient.invalidateQueries({ queryKey: ["boards", chatId] });
    };
    const handleReconnect = () => {
      queryClient.invalidateQueries({ queryKey: ["boards", chatId] });
    };
    const handleRenamed = ({ boardId: renamedId, name }) => {
      queryClient.setQueryData(["boards", chatId], (old) => {
        if (!old?.data?.boards) return old;
        return {
          ...old,
          data: {
            ...old.data,
            boards: old.data.boards.map(b =>
              b._id === renamedId ? { ...b, name } : b
            ),
          },
        };
      });
    };
    const handleCreated = ({ board }) => {
      const boardChatId = board?.chatId;
      if (!boardChatId) return;
      if (boardChatId !== chatId) return;
      queryClient.setQueryData(["boards", chatId], (old) => {
        if (!old?.data?.boards) return old;
        if (old.data.boards.some(b => b._id === board._id)) return old;
        return {
          ...old,
          data: { ...old.data, boards: [board, ...old.data.boards] },
        };
      });
      queryClient.invalidateQueries({ queryKey: ["boards", chatId] });
    };
    socket.on("board:deleted", handleDeleted);
    socket.on("board:renamed", handleRenamed);
    socket.on("board:created", handleCreated);
    socket.on("connect", handleReconnect);
    return () => {
      socket.off("board:deleted", handleDeleted);
      socket.off("board:renamed", handleRenamed);
      socket.off("board:created", handleCreated);
      socket.off("connect", handleReconnect);
    };
  }, [socket, chatId, queryClient]);

  const { data, isLoading } = useQuery({
    queryKey: ["boards", chatId],
    queryFn: () => getBoardsByChat(chatId),
    enabled: !!chatId,
  });

  const createMutation = useMutation({
    mutationFn: ({ name, type }) => createBoard({ chatId, name, type }),
    onSuccess: (res) => {
      const board = res?.data?.board;
      if (board) {
        queryClient.setQueryData(["boards", chatId], (old) => {
          if (!old?.data?.boards) return old;
          if (old.data.boards.some(b => b._id === board._id)) return old;
          return {
            ...old,
            data: { ...old.data, boards: [board, ...old.data.boards] },
          };
        });
        queryClient.invalidateQueries({ queryKey: ["boards", chatId] });
      }
      if (board?._id) {
        navigate(`/discussions/${chatId}/boards/${board._id}`);
      }
      setNewBoardName("");
      setNewBoardType("canvas");
      setIsCreating(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (boardId) => deleteBoard(boardId),
    onSuccess: (data, boardId) => {
      queryClient.setQueryData(["boards", chatId], (old) => {
        if (!old?.data?.boards) return old;
        return {
          ...old,
          data: { ...old.data, boards: old.data.boards.filter(b => b._id !== boardId) },
        };
      });
      queryClient.invalidateQueries({ queryKey: ["boards", chatId] });
      setDeleteConfirm(null);
    },
  });

  const handleCreate = () => {
    const name = newBoardName.trim() || "Untitled Board";
    createMutation.mutate({ name, type: newBoardType });
  };

  const handleDelete = (boardId, boardName) => {
    setDeleteConfirm({ boardId, boardName });
  };

  const boards = data?.data?.boards || [];

  return (
    <div className="flex flex-col h-full bg-bg text-text-secondary overflow-hidden relative">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--ax-bg-elevated); border-radius: 3px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: var(--ax-border-strong); }
        .bg-radial-grid {
          background-image: radial-gradient(var(--ax-border-strong) 1px, transparent 1px);
          background-size: 10px 10px;
        }
      `}</style>

      {/* Header Panel */}
      <div className="p-2.5 border-b border-border bg-bg/80 flex items-center gap-3 sticky top-0 z-30">
        {onClose ? (
          <button
            onClick={onClose}
            className="p-2 hover:bg-surface-hover rounded-full transition-colors shrink-0"
          >
            <ChevronLeft className="w-4.5 h-4.5 text-text-tertiary" />
          </button>
        ) : (
          <Link
            to={`/discussion/${chatId}`}
            className="p-2 hover:bg-surface-hover rounded-full transition-colors shrink-0"
          >
            <ChevronLeft className="w-4.5 h-4.5 text-text-tertiary" />
          </Link>
        )}

        <div className="w-full bg-surface rounded-xl p-2.5 px-4 border border-border flex items-center gap-3.5 group">
          <div className="absolute inset-0 opacity-10 pointer-events-none mix-blend-overlay">
            <div className="absolute inset-1.5 border border-text-tertiary rounded-lg" />
            <div className="absolute top-0 left-8 w-px h-full bg-text-tertiary" />
            <div className="absolute top-4 left-0 w-full h-px bg-text-tertiary" />
          </div>

          <div className="relative shrink-0">
            <div className="w-9 h-9 rounded-xl bg-bg/80 border border-border flex items-center justify-center">
              <LayoutTemplate className="w-4 h-4 text-primary-400" />
            </div>
          </div>

          <div className="relative z-10 min-w-0 flex flex-col justify-center">
            <h1 className="font-semibold text-[var(--ax-text-primary)] text-sm md:text-base tracking-tight leading-tight">
              Collaborative Workspaces
            </h1>
            
            <div className="flex items-center gap-1.5 opacity-90 mt-0.5">
              <span className="text-text-tertiary font-medium text-[10px] tracking-wide leading-none">
                {boards.length} Workspace{boards.length !== 1 ? "es" : ""} Available
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Container */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar relative z-10">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="relative flex items-center justify-center">
              <div className="w-10 h-10 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
              <Sparkles className="w-3.5 h-3.5 text-primary-400 absolute" />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Syncing boards...</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              <button
                onClick={() => setIsCreating(true)}
                className="group relative bg-surface/10 border-2 border-dashed border-border/80 hover:border-primary-500/40 rounded-xl p-4 transition-all duration-500 flex flex-col items-center justify-center gap-3 min-h-45 overflow-hidden"
              >
                <div className="absolute inset-0 bg-linear-to-b from-primary-500/2 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="w-10 h-10 rounded-lg bg-surface border border-border group-hover:border-primary-500/30 group-hover:bg-primary-500/10 flex items-center justify-center shadow-sm transition-all duration-500 group-hover:scale-105 group-hover:rotate-90">
                  <Plus className="w-4 h-4 text-text-tertiary group-hover:text-primary-400 transition-colors" />
                </div>
                <div className="text-center relative z-10">
                  <span className="block text-xs font-bold text-text-secondary group-hover:text-[var(--ax-text-primary)] transition-colors">
                    New Canvas Board
                  </span>
                  <span className="block text-[10px] text-text-tertiary font-medium mt-0.5 group-hover:text-text-tertiary transition-colors">
                    Launch realtime workspace
                  </span>
                </div>
              </button>

              {boards.map((board, index) => (
                <BoardCard
                  key={board._id}
                  board={board}
                  currentUser={authUser}
                  onDelete={handleDelete}
                  index={index}
                />
              ))}
            </div>

            {boards.length === 0 && !isCreating && (
              <div className="flex flex-col items-center justify-center py-20 text-center max-w-sm mx-auto">
                <div className="w-14 h-14 rounded-xl bg-surface border border-border flex items-center justify-center mb-4 shadow-md relative group">
                  <LayoutTemplate className="w-6 h-6 text-text-tertiary relative z-10" />
                </div>
                <h3 className="text-text-primary font-bold text-base tracking-tight">Workspace is empty</h3>
                <p className="text-text-tertiary text-xs mt-1 px-4 leading-relaxed">
                  Deploy infinite zoomable boards supporting sketches, shapes, files, and continuous synchronization.
                </p>
                <button
                  onClick={() => setIsCreating(true)}
                  className="mt-5 px-3.5 py-1.5 text-[11px] font-bold text-primary-400 hover:text-white bg-primary-950/40 hover:bg-primary-600 border border-primary-950/60 hover:border-primary-500 rounded-lg transition-all duration-200 shadow-md"
                >
                  Launch First Board
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Creation Modal View Overlay */}
      {isCreating && (
        <div className="absolute inset-0 bg-bg/75 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-bg border border-border/80 w-full max-w-sm rounded-xl p-5 shadow-2xl relative overflow-hidden">
            <h3 className="text-sm font-bold text-[var(--ax-text-primary)] mb-1 flex items-center gap-2">
              Setup Workspace
            </h3>
            <p className="text-[11px] text-text-tertiary mb-3.5 font-medium">Choose workspace type and name your workspace.</p>

            {/* Type selector */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { type: "canvas",    Icon: LayoutTemplate,  label: "Canvas" },
                { type: "document",  Icon: FileText,        label: "Document" },
                { type: "presentation", Icon: PresentationIcon, label: "Slides" },
              ].map(({ type, Icon, label }) => (
                <button
                  key={type}
                  onClick={() => setNewBoardType(type)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all duration-200 ${
                    newBoardType === type
                      ? "border-primary-500/60 bg-primary-500/10 text-[var(--ax-text-primary)]"
                      : "border-border/80 bg-surface/30 text-text-tertiary hover:border-border-strong hover:text-[var(--ax-text-primary)]"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${newBoardType === type ? "text-primary-400" : ""}`} />
                  <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
                </button>
              ))}
            </div>

            <input
              autoFocus
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
                if (e.key === "Escape") { setNewBoardName(""); setNewBoardType("canvas"); setIsCreating(false); }
              }}
              placeholder="e.g., Production Architecture Sketch"
              className="w-full bg-surface border border-border focus:border-primary-500/60 text-[var(--ax-text-primary)] rounded-lg px-3.5 py-2.5 outline-none focus:ring-4 focus:ring-primary-500/5 transition-all placeholder:text-text-tertiary text-xs mb-4 font-medium"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => { setNewBoardName(""); setNewBoardType("canvas"); setIsCreating(false); }}
                className="px-3.5 py-2 font-bold text-text-tertiary hover:text-[var(--ax-text-primary)] transition-colors rounded-lg hover:bg-surface border border-transparent hover:border-border"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={createMutation.isPending}
                className="px-3.5 py-2 font-bold text-white ax-btn-primary rounded-lg transition-all disabled:opacity-50 flex items-center gap-1.5"
              >
                {createMutation.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Overlay Modal */}
      {deleteConfirm && (
        <div className="absolute inset-0 bg-bg/75 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-bg border border-border/80 w-full max-w-sm rounded-xl p-5 shadow-2xl relative overflow-hidden">
            <h3 className="text-sm font-bold text-[var(--ax-text-primary)] mb-1.5 flex items-center gap-2">
              Delete Workspace?
            </h3>
            <p className="text-text-tertiary text-xs mb-5 leading-relaxed font-medium">
              Are you sure you want to completely delete <span className="text-danger-400 font-bold">"{deleteConfirm.boardName}"</span>? 
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-3.5 py-2 font-bold text-text-tertiary hover:text-[var(--ax-text-primary)] transition-colors rounded-lg hover:bg-surface border border-transparent hover:border-border"
              >
                Abort
              </button>
              <button
                onClick={() => deleteMutation.mutate(deleteConfirm.boardId)}
                disabled={deleteMutation.isPending}
                className="px-3.5 py-2 font-bold text-white bg-danger-500 hover:bg-danger-500/90 rounded-lg transition-all disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Purging Matrix..." : "Confirm Deletion"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
