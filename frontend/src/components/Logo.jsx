import { Handshake } from "lucide-react";

export const Logo = ({ size = "md", showText = true, className = "", orbitInset = "12px" }) => {
  const sizeClasses = {
    sm: { wrap: "w-10 h-10", text: "text-lg", icon: "w-4 h-4" },
    md: { wrap: "w-12 h-12", text: "text-xl", icon: "w-5 h-5" },
    lg: { wrap: "w-14 h-14", text: "text-2xl", icon: "w-6 h-6" },
    xl: { wrap: "w-18 h-18", text: "text-3xl", icon: "w-7.5 h-7.5" },
  };
  const s = sizeClasses[size] || sizeClasses.md;

  const dotSizes = {
    sm: "w-1 h-1",
    md: "w-1.5 h-1.5",
    lg: "w-1.5 h-1.5",
    xl: "w-1.5 h-1.5",
  };
  const ds = dotSizes[size] || dotSizes.md;

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className={`${s.wrap} rounded-xl relative flex items-center justify-center shrink-0`}
      >
        {/* Outer orbit — 4 dots */}
        <div className="absolute inset-0 rounded-full border border-(--ax-border-strong) animate-spin" style={{ animationDuration: "6s" }}>
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 ${ds} rounded-full bg-(--ax-logo-dot-1)`} />
          <div className={`absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 ${ds} rounded-full bg-(--ax-logo-dot-2)`} />
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 ${ds} rounded-full bg-(--ax-logo-dot-3)`} />
          <div className={`absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 ${ds} rounded-full bg-(--ax-logo-dot-4)`} />
        </div>
        {/* Inner orbit ring */}
        <div className="absolute rounded-full border border-(--ax-border)" style={{ inset: orbitInset }} />
        {/* Inner orbit — 3 dots */}
        <div className="absolute animate-spin rounded-full" style={{ inset: orbitInset, animationDuration: "8s", animationDirection: "reverse" }}>
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 ${ds} rounded-full bg-(--ax-logo-dot-5)`} />
          <div className={`absolute top-[75%] right-[7%] -translate-y-1/2 translate-x-1/2 ${ds} rounded-full bg-(--ax-logo-dot-6)`} />
          <div className={`absolute top-[75%] left-[7%] -translate-y-1/2 -translate-x-1/2 ${ds} rounded-full bg-(--ax-logo-dot-7)`} />
        </div>
        <Handshake className={`relative z-10 ${s.icon} text-(--ax-logo-icon) drop-shadow-md`} />
      </div>
      {showText && (
        <span
          className={`${s.text} font-display font-bold tracking-tight text-(--ax-text-primary)`}
        >
          Align
          <span className="ax-gradient-text">X</span>
        </span>
      )}
    </div>
  );
};
