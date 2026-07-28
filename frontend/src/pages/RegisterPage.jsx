import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useRegister } from "../hooks/useApi.js";
import { Logo } from "../components/Logo.jsx";
import { UserIcon, IdCardIcon, MailIcon, LockIcon, ArrowRightIcon, Loader2 } from "lucide-react";

export const RegisterPage = () => {
  const [registerData, setRegisterData] = useState({
    username: "",
    fullname: "",
    email: "",
    password: "",
  });
  const { registerMutation, isPending, error } = useRegister();
  const navigate = useNavigate();
  const handleSubmit = (e) => {
    e.preventDefault();
    registerMutation(registerData, {
      onSuccess: (data) => {
        navigate("/user/verify-email", {
          state: { email: registerData.email },
        });
      },
    });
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
              <img
                src="/mainImage.png"
                alt="Collaboration"
                className="w-44 lg:w-52 mx-auto drop-shadow-2xl"
              />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[var(--ax-text-primary)] px-4 leading-tight">
                Where teams align and move faster.
              </h3>
              <p className="text-[var(--ax-text-secondary)] text-xs leading-relaxed max-w-xs mx-auto">
                Collaborate seamlessly with real-time discussions, meetings and collaboartion tools — all in one workspace.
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
              Create Account
            </h2>
            <p className="text-[var(--ax-text-secondary)] text-xs mt-1">
              Join your team on AlignX and start collaborating.
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)] text-xs border border-[var(--ax-danger-500)]/20 text-center ax-animate-fade-in-up">
              {error.response?.data?.message || "Something went wrong"}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                  Username
                </label>
                <div className="relative group">
                  <IdCardIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                  <input
                    type="text"
                    placeholder="johndoe123"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none text-xs transition-all"
                    value={registerData.username}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        username: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                  Full Name
                </label>
                <div className="relative group">
                  <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                  <input
                    type="text"
                    placeholder="John Doe"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none text-xs transition-all"
                    value={registerData.fullname}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        fullname: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                Email Address
              </label>
              <div className="relative group">
                <MailIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                <input
                  type="email"
                  placeholder="name@company.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none text-xs transition-all"
                  value={registerData.email}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, email: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                Password
              </label>
              <div className="relative group">
                <LockIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none text-xs transition-all"
                  value={registerData.password}
                  onChange={(e) =>
                    setRegisterData({
                      ...registerData,
                      password: e.target.value,
                    })
                  }
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full ax-btn-primary py-3 mt-1 rounded-xl text-white text-xs font-bold transform transition active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  Create Account
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            <p className="text-center text-xs text-[var(--ax-text-tertiary)] mt-1">
              Already have an account?{" "}
              <Link
                to="/user/login"
                className="text-[var(--ax-primary-500)] font-semibold hover:text-[var(--ax-primary-400)] transition-colors"
              >
                Login
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
