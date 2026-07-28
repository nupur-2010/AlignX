import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  useLogin,
  useForgotPasswordRequest,
  useResendOtp,
} from "../hooks/useApi.js";
import { Logo } from "../components/Logo.jsx";
import { MailIcon, LockIcon, ArrowRightIcon, Loader2 } from "lucide-react";

export const LoginPage = () => {
  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });
  const { loginMutation, isPending1, error1 } = useLogin();
  const { resendOtpMutation } = useResendOtp();
  const navigate = useNavigate();
  const handleSubmit = (e) => {
    e.preventDefault();
    loginMutation(loginData, {
      onError: (error) => {
        const status = error?.response?.status;
        const errorMessage =
          error?.response?.data?.message || error?.response?.data || "";
        if (
          status === 400 &&
          errorMessage.toString().includes("User is not registered")
        ) {
          return navigate("/user/register");
        }
        if (
          status === 403 &&
          errorMessage.toString().includes("Email not verified")
        ) {
          resendOtpMutation({ email: loginData.email });
          return navigate("/user/verify-email", {
            state: { email: loginData.email },
          });
        }
      },
    });
  };
  const { forgotPasswordRequestMutation, isPending2, error2 } =
    useForgotPasswordRequest();
  const handleForgotPassword = () => {
    if (!loginData.email) {
      alert("Please enter your email to reset password");
      return;
    }
    forgotPasswordRequestMutation({ email: loginData.email });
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
                Collaborate seamlessly with your team in real time.
              </h3>
              <p className="text-[var(--ax-text-secondary)] text-xs leading-relaxed max-w-xs mx-auto">
                AlignX brings discussions, meetings and collaboartion tools together in one secure workspace.
              </p>
            </div>
          </div>
        </div>

        {/* Form side */}
        <div className="w-full md:w-3/5 p-5 sm:p-6 lg:p-7 flex flex-col justify-center">
          <div className="mb-7">
            <Logo size="xl" />
          </div>
          <div className="mb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ax-text-primary)]">
              Welcome Back
            </h2>
            <p className="text-[var(--ax-text-secondary)] text-xs mt-1">
              Sign in to continue collaborating with your team.
            </p>
          </div>

          {(error1 || error2) && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)] text-xs border border-[var(--ax-danger-500)]/20 text-center ax-animate-fade-in-up">
              {error1?.response?.data?.message ||
                error2?.response?.data?.message ||
                "Something went wrong"}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                Email Address
              </label>
              <div className="relative group">
                <MailIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                  <input
                    type="email"
                    placeholder="name@company.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all duration-200"
                  value={loginData.email}
                  onChange={(e) =>
                    setLoginData({ ...loginData, email: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={isPending2}
                  className="text-xs text-[var(--ax-primary-500)] hover:text-[var(--ax-primary-400)] transition-colors disabled:opacity-50 font-medium"
                >
                  {isPending2 ? "Sending..." : "Forgot Password?"}
                </button>
              </div>
              <div className="relative group">
                <LockIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all duration-200"
                  value={loginData.password}
                  onChange={(e) =>
                    setLoginData({ ...loginData, password: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending1}
              className="w-full ax-btn-primary py-3 rounded-xl text-white text-xs font-bold transform transition active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isPending1 ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            <p className="text-center text-xs text-[var(--ax-text-tertiary)]">
              Don't have an account?{" "}
              <Link
                to="/user/register"
                className="text-[var(--ax-primary-500)] font-semibold hover:text-[var(--ax-primary-400)] transition-colors"
              >
                Create Account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
