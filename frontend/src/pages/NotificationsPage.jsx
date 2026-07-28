import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  acceptRequest,
  rejectRequest,
  getIncomingRequests,
  getAcceptedRequests,
} from "../lib/api.js";
import { BellIcon, UserCheckIcon, MapPinIcon, X, SparklesIcon } from "lucide-react";

export const NotificationsPage = () => {
  const queryClient = useQueryClient();
  const { mutate: acceptRequestMutation, isPending: acceptPending } =
    useMutation({
      mutationFn: acceptRequest,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["friends"] });
        queryClient.invalidateQueries({ queryKey: ["incomingRequests"] });
      },
    });
  const { mutate: rejectRequestMutation, isPending: rejectPending } =
    useMutation({
      mutationFn: rejectRequest,
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: ["incomingRequests"] }),
    });
  const { data: incomingRequestsData = [], isLoading: isLoading1 } = useQuery({
    queryKey: ["incomingRequests"],
    queryFn: getIncomingRequests,
  });
  const incomingRequests = incomingRequestsData?.data || [];
  const { data: acceptedRequestsData = [], isLoading: isLoading2 } = useQuery({
    queryKey: ["acceptedRequests"],
    queryFn: getAcceptedRequests,
  });
  const acceptedRequests = acceptedRequestsData?.data || [];
  const [selectedUser, setSelectedUser] = useState(null);
  const [dismissedIds, setDismissedIds] = useState(() => {
    const ids = localStorage.getItem("dismissedNotifications");
    return ids ? JSON.parse(ids) : [];
  });
  const handleDismiss = (id) => {
    const updatedDismissedIds = [...dismissedIds, id];
    setDismissedIds(updatedDismissedIds);
    localStorage.setItem(
      "dismissedNotifications",
      JSON.stringify(updatedDismissedIds),
    );
  };
  const visibleAcceptedRequests = Array.isArray(acceptedRequests)
    ? acceptedRequests.filter(
        (notification) => !dismissedIds.includes(notification._id),
      )
    : [];

  return (
    <div className="min-h-screen bg-[var(--ax-bg)] relative overflow-hidden">
      <div className="relative z-10 p-4 sm:p-8 lg:p-12">
        <div className="max-w-4xl mx-auto space-y-12">
          <div className="relative group w-fit">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ax-text-primary)] tracking-tight uppercase">
              Notific
              <span className="ax-gradient-text">ations</span>
            </h1>
            <div className="h-1 w-8 bg-[var(--ax-primary-500)] rounded-full mt-1 transition-all duration-500 group-hover:w-full" />
          </div>
          {isLoading1 || isLoading2 ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-2 border-[var(--ax-primary-500)]/20 border-t-[var(--ax-primary-500)] rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {Array.isArray(incomingRequests) && incomingRequests.length > 0 && (
  <section className="space-y-4 ax-animate-fade-in-up">
    <h2 className="text-[11px] font-bold flex items-center gap-2 text-[var(--ax-text-secondary)] uppercase tracking-widest">
      <UserCheckIcon className="w-3.5 h-3.5 text-[var(--ax-primary-500)]" />
      Connection Requests
      <span className="ml-2 px-2 py-0.5 text-[9px] rounded-full bg-[var(--ax-primary-500)]/20 text-[var(--ax-primary-500)] border border-[var(--ax-primary-500)]/20">
        {incomingRequests.length}
      </span>
    </h2>
    <div className="grid gap-4">
      {incomingRequests.map((incomingRequest) => (
        <div
          key={incomingRequest._id}
          className="border border-[var(--ax-border)] rounded-2xl p-3 transition-all duration-300 bg-white/[0.06] hover:border-blue-500/40"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[var(--ax-border)]">
                  <img
                    src={incomingRequest.sender.profilePhoto || ""}
                    alt={incomingRequest.sender.username}
                    className="w-full h-full object-cover"
                  />
                </div>
              <div>
                <h3 className="text-[var(--ax-text-primary)] font-bold text-sm">
                  {incomingRequest.sender.fullname}
                </h3>
                <button
                  onClick={() =>
                    setSelectedUser(incomingRequest.sender)
                  }
                  className="text-[9px] font-black uppercase tracking-widest text-[var(--ax-primary-500)] hover:text-[var(--ax-primary-400)] transition-colors mt-1"
                >
                  View Profile
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  acceptRequestMutation(incomingRequest._id)
                }
                disabled={acceptPending}
                className="flex-1 sm:flex-none px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-[var(--ax-success-500)]/10 hover:bg-[var(--ax-success-500)] text-[var(--ax-success-500)] hover:text-white border border-[var(--ax-success-500)]/20 hover:border-[var(--ax-success-500)] transition-all duration-300 disabled:opacity-50"
              >
                Accept
              </button>
              <button
                onClick={() =>
                  rejectRequestMutation(incomingRequest._id)
                }
                disabled={rejectPending}
                className="flex-1 sm:flex-none px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-[var(--ax-danger-500)]/10 hover:bg-[var(--ax-danger-500)] text-[var(--ax-danger-500)] hover:text-white border border-[var(--ax-danger-500)]/20 hover:border-[var(--ax-danger-500)] transition-all duration-300 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  </section>
)}
{Array.isArray(visibleAcceptedRequests) &&
  visibleAcceptedRequests.length > 0 && (
    <section className="space-y-4 ax-animate-fade-in-up" style={{ animationDelay: "80ms" }}>
      <h2 className="text-[11px] font-bold flex items-center gap-2 text-[var(--ax-text-secondary)] uppercase tracking-widest">
        <BellIcon className="w-3.5 h-3.5 text-[var(--ax-primary-500)]" />
        New Connections
      </h2>
      <div className="grid gap-2">
        {visibleAcceptedRequests.map((notification) => (
          <div
            key={notification._id}
            className="border border-[var(--ax-border)]/50 rounded-2xl p-3 transition-all relative group bg-white/[0.06] hover:border-blue-500/40"
          >
            <button
              onClick={() => handleDismiss(notification._id)}
              className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 p-1.5 hover:bg-[var(--ax-surface-hover)] rounded-lg text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-all duration-200"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-4">
              <div className="w-7 h-7 rounded-full overflow-hidden border border-[var(--ax-border)] shrink-0">
                  <img
                    src={notification.receiver.profilePhoto || ""}
                    alt={notification.receiver.username}
                    className="w-full h-full object-cover"
                  />
                </div>
              <div className="flex-1 min-w-0 pr-8">
                <p className="text-xs text-[var(--ax-text-primary)]">
                  <span className="font-bold text-[var(--ax-text-primary)]">
                    {notification.receiver.username}
                  </span>
                  <span className="text-[var(--ax-text-secondary)]">
                    {" accepted your connection request"}
                  </span>
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )}
    {Array.isArray(incomingRequests) &&
  incomingRequests.length === 0 &&
  Array.isArray(visibleAcceptedRequests) &&
  visibleAcceptedRequests.length === 0 && (
    <div className="border border-[var(--ax-border)] rounded-3xl p-4 sm:p-6 flex flex-col items-center justify-center text-center relative overflow-hidden ax-animate-fade-in-up bg-white/[0.06] h-[60vh]">
      {/* Content context layer above the background blur effect settings */}
      <div className="relative z-10">
        <div className="ax-icon-pill mx-auto mb-4">
          <BellIcon className="text-[var(--ax-text-tertiary)]" />
        </div>
        <h3 className="font-display font-bold text-lg text-[var(--ax-text-primary)]">
          No Notifications
        </h3>
        <p className="text-[var(--ax-text-secondary)] text-sm mt-1">
          You're all caught up!
        </p>
      </div>
    </div>
  )}
            </>
          )}
        </div>
      </div>

      {/* ── PROFILE VIEW OVERLAY ── */}
      {selectedUser && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-md" onClick={() => setSelectedUser(null)} />
          <div className="relative w-full max-w-sm bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl overflow-hidden shadow-2xl">
            <button onClick={() => setSelectedUser(null)} className="absolute top-4 right-4 p-2 bg-[var(--ax-surface)]/50 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] transition-colors z-10">
              <X size={20} />
            </button>
            <div className="h-32 bg-linear-to-br from-[var(--ax-gradient-1)] via-[var(--ax-primary-600)] to-[var(--ax-gradient-4)]" />
            <div className="px-6 pb-8 flex flex-col items-center -mt-16">
              <div className="relative mb-4">
                {selectedUser.profilePhoto ? (
                  <img src={selectedUser.profilePhoto} className="w-32 h-32 rounded-3xl object-cover border-4 border-[var(--ax-bg-elevated)] shadow-xl" alt="Profile" />
                ) : (
                  <div className="w-32 h-32 rounded-3xl bg-[var(--ax-surface)] border-4 border-[var(--ax-bg-elevated)] flex items-center justify-center text-4xl font-bold text-[var(--ax-text-primary)] shadow-xl">
                    {selectedUser.fullname?.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">@{selectedUser.username}</h3>
              <p className="text-[var(--ax-primary-400)] text-sm font-medium mb-6">{selectedUser.fullname}</p>
              <div className="w-full space-y-3">
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">LOCATION</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{selectedUser.location || "—"}</p>
                </div>
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">ABOUT</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{selectedUser.bio || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
