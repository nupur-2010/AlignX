import { useEffect, useState } from "react";
import { useGetUser } from "../hooks/useGetUser.js";
import { useChangeProfile } from "../hooks/useApi.js";
import { CameraIcon, MapPinIcon, UserIcon, Loader2, SparklesIcon } from "lucide-react";

export const ProfilePage = () => {
  const { isLoading, authUser } = useGetUser();
  const [profileData, setProfileData] = useState({
    photo: null,
    bio: "",
    location: "",
  });
  useEffect(() => {
    if (authUser) {
      setProfileData({
        photo: authUser?.profilePhoto || "",
        bio: authUser?.bio || "",
        location: authUser?.location || "",
      });
    }
  }, [authUser]);
  const { changeProfileMutation, isPending, error } = useChangeProfile();
  const handleSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData();
    if (profileData.photo) {
      formData.append("photo", profileData.photo);
    }
    formData.append("bio", profileData.bio);
    formData.append("location", profileData.location);
    changeProfileMutation(formData);
  };
  const previewImage =
    profileData.photo instanceof File
      ? URL.createObjectURL(profileData.photo)
      : authUser?.profilePhoto;

  const firstName = authUser?.fullname?.split(" ")[0] || authUser?.username || "there";

  return (
    <div className="min-h-screen w-full bg-[var(--ax-bg)] relative overflow-hidden flex items-center justify-center px-4 py-12">

      <div className="relative z-10 w-full max-w-lg md:max-w-4xl">
        <div className="ax-glass border border-[var(--ax-border-strong)] rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 ax-animate-scale-in">
          {/* Decorative top gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1 ax-gradient-bg" />

          <div className="mb-8 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-tertiary)] mb-2">
              Your Workspace Identity
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ax-text-primary)]">
              Hello, <span className="ax-gradient-text">{firstName}</span>
            </h1>
            <p className="mt-2 text-sm text-[var(--ax-text-secondary)]">
              Customize how you appear to your connections.
            </p>
          </div>

          {error && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)] text-xs border border-[var(--ax-danger-500)]/20 text-center ax-animate-fade-in-up">
              {error.response?.data?.message || "Something went wrong"}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="flex flex-col md:flex-row md:gap-10">
              {/* Avatar column */}
              <div className="flex flex-col items-center gap-4 md:w-64 md:shrink-0 mb-7 md:mb-0">
                <div className="relative group">
                  <div className="relative w-50 h-50 rounded-full overflow-hidden border-2 border-[var(--ax-border-strong)] bg-[var(--ax-surface)] flex items-center justify-center shadow-2xl">
                    {previewImage ? (
                      <img
                        src={previewImage}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="w-12 h-12 text-[var(--ax-text-tertiary)]" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        setProfileData({ ...profileData, photo: file });
                      }}
                    />
                    <span className="flex items-center justify-center w-10 h-10 rounded-full ax-gradient-bg text-white shadow-lg shadow-[var(--ax-primary-500)]/30 hover:scale-110 transition-transform duration-200">
                      <CameraIcon className="w-4 h-4" />
                    </span>
                  </label>
                </div>
                <label className="cursor-pointer group">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      setProfileData({ ...profileData, photo: file });
                    }}
                  />
                </label>
              </div>

              {/* Fields column */}
              <div className="flex-1 space-y-7">
                {/* Bio */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1 flex items-center gap-1.5">
                    <SparklesIcon className="w-3 h-3 text-[var(--ax-primary-500)]" />
                    About You
                  </label>
                  <textarea
                    value={profileData.bio}
                    onChange={(e) =>
                      setProfileData({ ...profileData, bio: e.target.value })
                    }
                    placeholder="Write a short bio..."
                    className="w-full px-4 py-3 text-sm rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all resize-none h-24"
                  />
                </div>

                {/* Location */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--ax-text-secondary)] ml-1 flex items-center gap-1.5">
                    <MapPinIcon className="w-3 h-3 text-[var(--ax-danger-500)]" />
                    Location
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={profileData.location}
                      onChange={(e) =>
                        setProfileData({ ...profileData, location: e.target.value })
                      }
                      placeholder="City, Country"
                      className="w-full pl-11 pr-4 py-3 text-sm rounded-xl bg-[var(--ax-bg-elevated)]/60 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:ring-4 focus:ring-[var(--ax-primary-500)]/10 focus:border-[var(--ax-primary-500)]/50 focus:bg-[var(--ax-bg-elevated)] outline-none transition-all"
                    />
                    <MapPinIcon className="w-4 h-4 text-[var(--ax-text-tertiary)] absolute left-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full ax-btn-primary py-3.5 rounded-xl text-white text-sm font-bold shadow-lg shadow-[var(--ax-primary-500)]/20 transform transition active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Profile"
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes spin-slow {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            .animate-spin-slow { animation: spin-slow 8s linear infinite; }
            @keyframes shake {
              0%, 100% { transform: translateX(0); }
              25% { transform: translateX(-4px); }
              75% { transform: translateX(4px); }
            }
            .animate-shake { animation: shake 0.3s ease-in-out; }
          `,
        }}
      />
    </div>
  );
};
