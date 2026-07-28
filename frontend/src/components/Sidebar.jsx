import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  HomeIcon,
  MessageSquareIcon,
  PhoneIcon,
  BellIcon,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from "lucide-react";
import { Logo } from "./Logo.jsx";
import { ThemeToggle } from "./ThemeToggle.jsx";
import { useGetUser } from "../hooks/useGetUser";
import { logout } from "../lib/api";

const NAV_ITEMS = [
  {
    to: "/home",
    label: "Home",
    icon: HomeIcon,
    iconClass: "text-violet-400 drop-shadow-[0_0_10px_rgba(167,139,250,0.6)]",
    activeClass: "bg-violet-500/12 border-violet-500/25 text-[var(--ax-text-primary)]",
    hoverClass: "hover:bg-violet-500/8 hover:border-violet-500/20",
    containerClass: "bg-violet-500/15 ring-violet-500/40",
  },
  {
    to: "/discussions",
    label: "Collaborations",
    icon: MessageSquareIcon,
    iconClass: "text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.6)]",
    activeClass: "bg-cyan-500/12 border-cyan-500/25 text-[var(--ax-text-primary)]",
    hoverClass: "hover:bg-cyan-500/8 hover:border-cyan-500/20",
    containerClass: "bg-cyan-500/15 ring-cyan-500/40",
  },
  {
    to: "/meetings",
    label: "Meetings",
    icon: PhoneIcon,
    iconClass: "text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.6)]",
    activeClass: "bg-emerald-500/12 border-emerald-500/25 text-[var(--ax-text-primary)]",
    hoverClass: "hover:bg-emerald-500/8 hover:border-emerald-500/20",
    containerClass: "bg-emerald-500/15 ring-emerald-500/40",
  },
  {
    to: "/notifications",
    label: "Notifications",
    icon: BellIcon,
    iconClass: "text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.6)]",
    activeClass: "bg-amber-500/12 border-amber-500/25 text-[var(--ax-text-primary)]",
    hoverClass: "hover:bg-amber-500/8 hover:border-amber-500/20",
    containerClass: "bg-amber-500/15 ring-amber-500/40",
  },
];

export const Sidebar = ({ overlay = false, onClose }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { authUser } = useGetUser();
  const [expanded, setExpanded] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  // force expanded when used as mobile overlay
  const isExpanded = overlay ? true : expanded;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      queryClient.setQueryData(["authUser"], null);
      queryClient.clear();
      navigate("/user/login", { replace: true });
    } catch {
      setLoggingOut(false);
    }
  };

  const isActive = (path) => location.pathname === path;

  return (
    <aside
      className={`${overlay ? "flex" : "hidden lg:flex"} flex-col h-screen sticky top-0 border-r border-[var(--ax-border)] ax-elevated transition-all duration-300 z-40 ${
        isExpanded ? "w-56" : "w-16"
      }`}
    >
      {/* Header: logo + AlignX + theme toggle (expanded) | theme toggle only (collapsed) */}
      <div className="h-16 flex items-center px-2 border-b border-[var(--ax-border)]">
        {isExpanded ? (
          <div className="flex items-center justify-between w-full px-1">
            <Link to="/home" className="flex items-center gap-2.5">
              <Logo size="sm" showText={false} orbitInset="6px" />
              <span className="text-2xl font-sans font-bold tracking-tight text-[var(--ax-text-primary)] whitespace-nowrap">
                Align<span className="ax-gradient-text">X</span>
              </span>
            </Link>
            <ThemeToggle />
          </div>
        ) : (
          <div className="flex items-center justify-center w-full">
            <ThemeToggle />
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-1.5 overflow-y-auto flex flex-col">
        <div className="space-y-1.5 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`group relative flex items-center rounded-xl transition-all duration-200 border ${
                  isExpanded ? "px-2.5 py-2 gap-3" : "justify-center px-2 py-2.5"
                } ${
                  active
                    ? `${item.activeClass}`
                    : `border-transparent text-[var(--ax-text-secondary)] ${item.hoverClass} hover:text-[var(--ax-text-primary)]`
                }`}
              >
                <div
                  className={`shrink-0 p-2 rounded-lg transition-all duration-200 ring-1 ${
                    active
                      ? `${item.containerClass}`
                      : "bg-transparent ring-transparent group-hover:bg-[var(--ax-surface)]"
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] transition-all duration-200 ${
                      item.iconClass
                    } ${active ? "opacity-100" : "opacity-60 group-hover:opacity-100"}`}
                  />
                </div>
                {isExpanded && (
                  <span className="text-sm font-medium whitespace-nowrap">
                    {item.label}
                  </span>
                )}
                {!isExpanded && (
                  <span className="ax-tooltip">{item.label}</span>
                )}
              </Link>
            );
          })}
        </div>
        {/* Collapse button — closes overlay on mobile, toggles expand on desktop */}
        <button
          onClick={overlay ? onClose : () => setExpanded(!expanded)}
          className={`group relative flex items-center mb-2 rounded-xl transition-all duration-200 border border-transparent text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] hover:bg-[var(--ax-surface-hover)] ${
            isExpanded ? "justify-center px-2.5 py-2 gap-3 w-full" : "justify-center px-2 py-2.5 w-full"
          }`}
        >
          {isExpanded ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
          <span className="ax-tooltip">{overlay ? "Close" : isExpanded ? "Collapse" : "Expand"}</span>
        </button>
      </nav>

      {/* Footer: profile button */}
      <div className="p-2 border-t border-[var(--ax-border)]">
        <Link
          to="/user/profile"
          className={`group relative flex items-center rounded-xl transition-all duration-200 border border-transparent text-[var(--ax-text-secondary)] hover:bg-[var(--ax-surface-hover)] hover:text-[var(--ax-text-primary)] ${
            isExpanded ? "px-2.5 py-2 gap-3" : "justify-center px-2 py-2.5"
          } ${isActive("/user/profile") ? "bg-[var(--ax-surface)] border-[var(--ax-border-strong)] text-[var(--ax-text-primary)]" : ""}`}
        >
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--ax-border)]">
              <img
                src={authUser?.profilePhoto || "/default-avatar.png"}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[var(--ax-success-500)] border-2 border-[var(--ax-bg-elevated)] rounded-full" />
          </div>
          {isExpanded && (
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <p className="text-[13px] text-[var(--ax-text-tertiary)] truncate flex-1">
                @{authUser?.username}
              </p>
              <button
                onClick={(e) => { e.preventDefault(); handleLogout(); }}
                disabled={loggingOut}
                className="p-1.5 rounded-lg text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] hover:bg-[var(--ax-surface-hover)] transition-all"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {!isExpanded && <span className="ax-tooltip">Profile</span>}
        </Link>
      </div>
    </aside>
  );
};
