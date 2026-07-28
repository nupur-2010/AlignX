import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getMyChats,
  createGroup,
  getChat,
  getFriends,
  updateGroupInfo,
  addMemberToGroup,
  makeAdmin,
  removeAdmin,
  leaveGroup,
  removeUserFromGroup,
} from "../lib/api.js";

// ========== QUERIES ==========

// Fetch all chats (DMs + Groups)
export const useGetMyChats = () => {
  return useQuery({
    queryKey: ["myChats"],
    queryFn: getMyChats,
    staleTime: 0,
    refetchOnMount: true,
    refetchInterval: 1000 * 60 * 5,
  });
};

// Get or create chat with a friend
export const useGetChatWithFriend = () => {
  return useMutation({
    mutationFn: (otherUserId) => getChat(otherUserId),
  });
};

// Fetch friends list
export const useGetFriendsForGroup = () => {
  return useQuery({
    queryKey: ["friendsForGroup"],
    queryFn: getFriends,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
};

// ========== MUTATIONS ==========

// Create new group
export const useCreateGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupData) => createGroup(groupData),
    onSuccess: (data) => {
      // Directly update cache with the new group returned from server
      if (data?.data) {
        queryClient.setQueryData(["myChats"], (old) => {
          if (!old) return { data: [data.data] }
          const exists = old.data?.some(c => c._id === data.data._id)
          if (exists) return old
          return { ...old, data: [data.data, ...(old.data || [])] }
        })
      }
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Update group info
export const useUpdateGroupInfo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (updateData) => updateGroupInfo(updateData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Add member to group
export const useAddMemberToGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addMemberData) => addMemberToGroup(addMemberData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Make user admin
export const useMakeAdmin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (makeAdminData) => makeAdmin(makeAdminData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Remove user from admin
export const useRemoveAdmin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (removeAdminData) => removeAdmin(removeAdminData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Leave group
export const useLeaveGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (chatId) => leaveGroup(chatId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};

// Remove user from group
export const useRemoveUserFromGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (removeData) => removeUserFromGroup(removeData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    },
  });
};