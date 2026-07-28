import { useState, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useVerifyEmail, useResendOtp } from "../hooks/useApi.js";
import { Logo } from "../components/Logo.jsx";
import { MailCheckIcon, Loader2, KeyRoundIcon } from "lucide-react";

export const VerifyEmailPage = () => {
  const [otp, setOtp] = useState(new Array(6).fill(""));
  const inputRefs = useRef([]);
  const { verifyEmailMutation, isPending1, error1 } = useVerifyEmail();
  const { resendOtpMutation, isPending2, error2 } = useResendOtp();
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email;
  const handleChange = (element, index) => {
    if (isNaN(element.value)) return false;
    const newOtp = [...otp];
    newOtp[index] = element.value;
    setOtp(newOtp);
    if (element.value !== "" && index < 5) {
      inputRefs.current[index + 1].focus();
    }
  };
  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1].focus();
    }
  };
  const handleVerifyEmail = (e) => {
    e.preventDefault();
    const finalOtp = otp.join("");
    verifyEmailMutation(
      { email, otp: finalOtp },
      {
        onSuccess: () => {
          navigate("/user/login");
        },
      },
    );
  };
  const handleResendOtp = () => {
    resendOtpMutation({ email });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--ax-bg)] px-4 relative overflow-hidden">
      {/* Gradient blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-0 -left-20 w-[28rem] h-[28rem] rounded-full bg-[var(--ax-gradient-1)] opacity-20 blur-[120px] animate-pulse" />
        <div className="absolute bottom-0 -right-20 w-[30rem] h-[30rem] rounded-full bg-[var(--ax-gradient-2)] opacity-20 blur-[120px] animate-pulse" style={{ animationDelay: "1.5s" }} />
        <div className="absolute top-1/2 left-1/3 w-[24rem] h-[24rem] rounded-full bg-[var(--ax-gradient-4)] opacity-15 blur-[120px] animate-pulse" style={{ animationDelay: "3s" }} />
      </div>

      <div className="relative z-10 w-full max-w-4xl ax-glass border border-[var(--ax-border-strong)] rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row ax-animate-scale-in">
        {/* Form side */}
        <div className="w-full md:w-1/2 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <Logo size="lg" />
          </div>
          <div className="mb-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ax-text-primary)]">
              Verify Email
            </h2>
            <p className="text-[var(--ax-text-secondary)] text-sm mt-1">
              Enter the 6-digit code sent to your inbox.
            </p>
          </div>

          {(error1 || error2) && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)] text-xs border border-[var(--ax-danger-500)]/20 text-center ax-animate-fade-in-up">
              {error1?.response?.data?.message ||
                error2?.response?.data?.message ||
                "Something went wrong"}
            </div>
          )}

          <form onSubmit={handleVerifyEmail} className="space-y-6">
            <div className="space-y-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1 flex items-center gap-1.5">
                <KeyRoundIcon className="w-3 h-3 text-[var(--ax-primary-500)]" />
                Security Code
              </label>
              <div className="flex justify-between gap-2">
                {otp.map((data, index) => (
                  <input
                    key={index}
                    type="text"
                    maxLength="1"
                    ref={(el) => (inputRefs.current[index] = el)}
                    value={data}
                    onChange={(e) => handleChange(e.target, index)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    className="w-10 h-12 sm:w-12 sm:h-14 bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] text-xl font-bold text-center rounded-xl focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all"
                  />
                ))}
              </div>
              <p className="text-[10px] text-[var(--ax-text-tertiary)] mt-2 text-center">
                OTP sent to{" "}
                <span className="text-[var(--ax-primary-500)] font-semibold">
                  {email}
                </span>
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending1}
                className="w-full ax-btn-primary py-3 rounded-xl text-white text-sm font-bold shadow-lg shadow-[var(--ax-primary-500)]/20 transform transition active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {isPending1 ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify Account"
                )}
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={isPending2}
                className="w-full py-2.5 rounded-xl border border-[var(--ax-border)] bg-[var(--ax-surface)]/30 text-[var(--ax-text-secondary)] text-xs font-bold hover:bg-[var(--ax-surface-hover)] hover:text-[var(--ax-text-primary)] transition-all disabled:opacity-50"
              >
                {isPending2 ? "Resending..." : "Resend Code"}
              </button>
            </div>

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

        {/* Visual side */}
        <div className="hidden md:flex w-1/2 bg-[var(--ax-bg-elevated)]/40 items-center justify-center p-12 relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiLz48L3N2Zz4=')] opacity-30" />
          <div className="absolute inset-0 bg-linear-to-br from-[var(--ax-primary-500)]/10 to-transparent" />
          <div className="relative z-10 text-center space-y-8">
            <div className="relative inline-block ax-animate-float">
              <div className="absolute inset-0 bg-[var(--ax-primary-500)] rounded-full blur-3xl opacity-25 animate-pulse" />
              <MailCheckIcon className="w-32 h-32 lg:w-40 lg:h-40 mx-auto text-[var(--ax-primary-500)] drop-shadow-2xl" />
            </div>
            <div className="space-y-3">
              <h3 className="font-display text-xl font-bold text-[var(--ax-text-primary)] px-4 leading-tight">
                Secure your workspace
              </h3>
              <p className="text-[var(--ax-text-secondary)] text-sm leading-relaxed max-w-xs mx-auto">
                We're verifying it's really you. Enter the code to unlock your AlignX account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
