import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useResetPassword } from "../hooks/useApi.js";
import { Logo } from "../components/Logo.jsx";
import { LockIcon, ArrowRightIcon, Loader2, ShieldCheckIcon } from "lucide-react";

export const ResetPasswordPage = () => {
  const [resetData, setResetData] = useState({
    password: "",
  });
  const { unhashedToken } = useParams();
  const navigate = useNavigate();
  const { resetPasswordMutation, isPending, error } = useResetPassword();
  const handleSubmit = (e) => {
    e.preventDefault();
    resetPasswordMutation(
      {
        password: resetData.password,
        unhashedToken,
      },
      {
        onSuccess: (data) => {
          alert(
            "Password reset successful! You can now login with your new password",
          );
          navigate("/user/login");
        },
      },
    );
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--ax-bg)] px-4 relative overflow-hidden">

      <div className="relative z-10 w-full max-w-3xl ax-glass border border-[var(--ax-border-strong)] rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row ax-animate-scale-in">
        {/* Visual side */}
        <div className="hidden md:flex md:w-2/5 bg-[var(--ax-bg-elevated)]/40 items-center justify-center p-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiLz48L3N2Zz4=')] opacity-30" />
          <div className="absolute inset-0 bg-linear-to-br from-[var(--ax-primary-500)]/10 to-transparent" />
          <div className="relative z-10 text-center space-y-5">
            <div className="relative inline-block ax-animate-float">
              <ShieldCheckIcon className="w-24 h-24 lg:w-28 lg:h-28 mx-auto text-[var(--ax-primary-500)] drop-shadow-2xl" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[var(--ax-text-primary)] px-4 leading-tight">
                Account Recovery
              </h3>
              <p className="text-[var(--ax-text-secondary)] text-xs leading-relaxed max-w-xs mx-auto">
                Once updated, use your new password to access your workspace and conversations.
              </p>
            </div>
          </div>
        </div>

        {/* Form side */}
        <div className="w-full md:w-3/5 p-5 sm:p-6 lg:p-7 flex flex-col justify-center">
          <div className="mb-6">
            <Logo size="xl" />
          </div>
          <div className="mb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ax-text-primary)]">
              Reset Password
            </h2>
            <p className="text-[var(--ax-text-secondary)] text-xs mt-1">
              Secure your account with a new, strong password.
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)] text-xs border border-[var(--ax-danger-500)]/20 text-center ax-animate-fade-in-up">
              {error.response?.data?.message || "Something went wrong"}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                New Password
              </label>
              <div className="relative group">
                <LockIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all"
                  value={resetData.password}
                  onChange={(e) =>
                    setResetData({ ...resetData, password: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full ax-btn-primary py-3 rounded-xl text-white text-xs font-bold transform transition active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  Change Password
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            <div className="text-center">
              <Link
                to="/user/login"
                className="text-xs text-[var(--ax-primary-500)] font-semibold hover:text-[var(--ax-primary-400)] transition-colors"
              >
                Back to Login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
