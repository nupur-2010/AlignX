import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BellIcon,
  LogOutIcon,
  MapPinIcon,
  Settings2Icon,
  Sun,
  Moon,
  Eye,
  ChevronLeft,
  Menu,
  X,
} from "lucide-react";
import { useGetUser } from "../hooks/useGetUser";
import { useLogout } from "../hooks/useApi";
import { useTheme, THEMES } from "../context/ThemeContext.jsx";
import { Logo } from "./Logo.jsx";

const THEME_ICONS = {
  [THEMES.dark]: Moon,
  [THEMES.light]: Sun,
  [THEMES.eyeshield]: Eye,
};

const THEME_LABELS = {
  [THEMES.dark]: "Dark",
  [THEMES.light]: "Light",
  [THEMES.eyeshield]: "Eyeshield",
};

const THEME_ICON_CLASS = {
  [THEMES.dark]: "text-[var(--ax-primary-400)] drop-shadow-[0_0_8px_var(--ax-primary-400)]",
  [THEMES.light]: "text-[var(--ax-warning-400)] drop-shadow-[0_0_8px_var(--ax-warning-400)]",
  [THEMES.eyeshield]: "text-[var(--ax-success-400)] drop-shadow-[0_0_8px_var(--ax-success-400)]",
};

export const Navbar = () => {
  const location = useLocation();
  const isChatPage = /^\/discussion\/[^/]+$/.test(location.pathname);
  const { authUser } = useGetUser();
  const [showProfile, setShowProfile] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const profileRef = useRef(null);
  const { logoutMutation } = useLogout();
  const { theme, cycleTheme, THEMES: ThemeEnum } = useTheme();

  const ThemeIcon = THEME_ICONS[theme];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const pageTitle = (() => {
    if (location.pathname.startsWith("/discussions")) return "Discussions";
    if (location.pathname.startsWith("/meetings")) return "Meetings";
    if (location.pathname.startsWith("/notifications")) return "Notifications";
    if (location.pathname.startsWith("/user/profile")) return "Profile";
    if (location.pathname === "/home") return "Home";
    return "";
  })();

  return (
    <nav className="sticky top-0 z-50 h-16 ax-glass border-b border-[var(--ax-border)]">
      <div className="max-w-7xl mx-auto w-full h-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-full">
          {/* Left */}
          <div className="flex items-center gap-3 min-w-0">
            {isChatPage ? (
              <Link
                to="/discussions"
                className="flex items-center gap-2 group transition-all"
              >
                <Logo size="sm" showText={false} />
                <span className="text-lg font-display font-bold tracking-tight text-[var(--ax-text-primary)] hidden sm:block">
                  Align<span className="ax-gradient-text">X</span>
                </span>
              </Link>
            ) : (
              <>
                <Link to="/home" className="lg:hidden">
                  <Logo size="sm" />
                </Link>
                {pageTitle && (
                  <div className="hidden sm:flex items-center gap-2">
                    {location.pathname !== "/home" && (
                      <Link
                        to="/home"
                        className="text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)] transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </Link>
                    )}
                    <h1 className="text-lg font-display font-bold text-[var(--ax-text-primary)] truncate">
                      {pageTitle}
                    </h1>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme toggle */}
            <button
              onClick={cycleTheme}
              className="group relative p-2.5 rounded-xl bg-[var(--ax-surface)] border border-[var(--ax-border)] hover:border-[var(--ax-border-strong)] hover:bg-[var(--ax-surface-hover)] transition-all"
              aria-label="Toggle theme"
            >

              <ThemeIcon className={`w-5 h-5 transition-all duration-200 ${THEME_ICON_CLASS[theme]}`} />
              <span className="ax-tooltip">{THEME_LABELS[theme]} theme</span>
            </button>

            {/* Notifications */}
            <Link to="/notifications" className="relative group hidden sm:block">
              <button className="p-2.5 rounded-xl bg-[var(--ax-surface)] border border-[var(--ax-border)] hover:border-[var(--ax-border-strong)] hover:bg-[var(--ax-surface-hover)] transition-all">
                <BellIcon className="w-5 h-5 text-[var(--ax-warning-400)] drop-shadow-[0_0_8px_var(--ax-warning-400)] transition-all" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-[var(--ax-danger-500)] rounded-full border-2 border-[var(--ax-bg-elevated)]" />
              </button>
              <span className="ax-tooltip">Notifications</span>
            </Link>

            {/* Profile */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setShowProfile((prev) => !prev)}
                className={`flex items-center gap-2 p-1 pr-3 rounded-full border transition-all ${
                  showProfile
                    ? "bg-[var(--ax-surface)] border-[var(--ax-primary-500)]/50 ring-4 ring-[var(--ax-primary-500)]/10"
                    : "bg-[var(--ax-surface)] border-[var(--ax-border)] hover:border-[var(--ax-border-strong)]"
                }`}
              >
                <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--ax-border)]">
                  <img
                    src={authUser?.profilePhoto}
                    alt="User profile photo"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-[11px] font-bold text-[var(--ax-text-primary)] leading-tight truncate max-w-20">
                    {authUser?.fullname?.split(" ")[0]}
                  </p>
                  <p className="text-[9px] text-[var(--ax-success-400)] font-medium">
                    Online
                  </p>
                </div>
              </button>

              {showProfile && (
                <div className="absolute top-14 right-0 w-72 ax-elevated border border-[var(--ax-border-strong)] rounded-2xl shadow-2xl p-2 z-50 ax-animate-scale-in">
                  <div className="p-4 flex flex-col items-center border-b border-[var(--ax-border)]">
                    <div className="relative mb-3">
                      <img
                        src={authUser?.profilePhoto || "/default-avatar.png"}
                        alt="Profile photo"
                        className="w-16 h-16 rounded-full object-cover border-2 border-[var(--ax-primary-500)]/20 p-1"
                      />
                      <div className="absolute bottom-1 right-1 w-3 h-3 bg-[var(--ax-success-500)] border-2 border-[var(--ax-bg-elevated)] rounded-full" />
                    </div>
                    <h2 className="text-sm font-bold text-[var(--ax-text-primary)] leading-none">
                      {authUser?.username}
                    </h2>
                    <p className="text-[11px] text-[var(--ax-text-tertiary)] mt-1">
                      {authUser?.email}
                    </p>
                  </div>
                  {(authUser?.bio || authUser?.location) && (
                    <div className="px-4 py-3 space-y-2">
                      {authUser?.bio && (
                        <p className="text-[11px] text-[var(--ax-text-secondary)] italic text-center line-clamp-2">
                          {authUser?.bio}
                        </p>
                      )}
                      {authUser?.location && (
                        <div className="flex items-center justify-center gap-1 text-[var(--ax-text-tertiary)]">
                          <MapPinIcon className="w-3 h-3 text-[var(--ax-danger-400)]" />
                          <span className="text-[10px] font-medium">
                            {authUser?.location}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-1 pt-2 border-t border-[var(--ax-border)]">
                    <Link
                      to="/user/profile"
                      onClick={() => setShowProfile(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[var(--ax-primary-500)]/10 text-[var(--ax-text-secondary)] hover:text-[var(--ax-primary-400)] transition-colors"
                    >
                      <Settings2Icon className="w-4 h-4 text-violet-400" />
                      <span className="text-xs font-semibold">Edit Profile</span>
                    </Link>
                    <button
                      onClick={() => {
                        setShowProfile(false);
                        logoutMutation();
                      }}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[var(--ax-danger-500)]/10 text-[var(--ax-text-secondary)] hover:text-[var(--ax-danger-400)] transition-colors w-full text-left"
                    >
                      <LogOutIcon className="w-4 h-4 text-[var(--ax-danger-400)]" />
                      <span className="text-xs font-semibold">Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              className="lg:hidden p-2 rounded-xl bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-secondary)]"
              onClick={() => setShowMobileMenu((v) => !v)}
            >
              {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile side drawer */}
      {showMobileMenu && (
        <>
          <div
            className="fixed inset-0 bg-[var(--ax-bg)]/80 z-40 lg:hidden animate-[fadeIn_0.15s_ease-out]"
            onClick={() => setShowMobileMenu(false)}
          />
          <div className="fixed top-16 left-0 bottom-0 w-64 z-50 lg:hidden bg-[var(--ax-bg)] border-r border-[var(--ax-border)] p-5 overflow-y-auto ax-animate-slide-in-left">
            <div className="flex flex-col gap-2">
              {[
                { to: "/home", label: "Home", iconClass: "text-violet-400" },
                { to: "/discussions", label: "Discussions", iconClass: "text-cyan-400" },
                { to: "/meetings", label: "Meetings", iconClass: "text-emerald-400" },
                { to: "/notifications", label: "Notifications", iconClass: "text-amber-400" },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setShowMobileMenu(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    location.pathname === item.to
                      ? "bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-400)]"
                      : "text-[var(--ax-text-secondary)] hover:bg-[var(--ax-surface-hover)]"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${item.iconClass}`} />
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </nav>
  );
};
