import { axiosInstance } from "./axios.js";

const getUser = async () => {
  try {
    const result = await axiosInstance.get("/user/me");
    return result.data;
  } catch (error) {
    return null;
  }
};

const register = async (registerData) => {
  const result = await axiosInstance.post("/user/register", registerData);
  return result.data;
};

const verifyEmail = async (verifyEmailData) => {
  const result = await axiosInstance.post(
    "/user/verify-email",
    verifyEmailData,
  );
  return result.data;
};

const resendOtp = async (resendOtpData) => {
  const result = await axiosInstance.post("/user/resend-otp", resendOtpData);
  return result.data;
};

const login = async (loginData) => {
  const result = await axiosInstance.post("/user/login", loginData);
  return result.data;
};

const changeProfile = async (formData) => {
  const result = await axiosInstance.post("/user/profile", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return result.data;
};

const forgotPasswordRequest = async (forgotPasswordRequestData) => {
  const result = await axiosInstance.post(
    "/user/forgot-password",
    forgotPasswordRequestData,
  );
  return result.data;
};

const resetPassword = async (resetPasswordData) => {
  const result = await axiosInstance.post(
    `/user/reset-password/${resetPasswordData.unhashedToken}`,
    resetPasswordData,
  );
  return result.data;
};

const logout = async () => {
  const result = await axiosInstance.post("/user/logout");
  return result.data;
};

const getFriends = async () => {
  const result = await axiosInstance.get("/friend/get-all-friends");
  return result.data;
};

const getRecommendedUsers = async () => {
  const result = await axiosInstance.get("/friend/get-recommended-users");
  return result.data;
};

const sendRequest = async (userId) => {
  const result = await axiosInstance.post(`/friend/send-request/${userId}`);
  return result.data;
};

const acceptRequest = async (userId) => {
  const result = await axiosInstance.put(`/friend/accept-request/${userId}`);
  return result.data;
};

const rejectRequest = async (userId) => {
  const result = await axiosInstance.put(`/friend/reject-request/${userId}`);
  return result.data;
};

const getIncomingRequests = async () => {
  const result = await axiosInstance.get("/friend/incoming-requests");
  return result.data;
};

const getOutgoingRequests = async () => {
  const result = await axiosInstance.get("/friend/outgoing-requests");
  return result.data;
};

const getAcceptedRequests = async () => {
  const result = await axiosInstance.get("/friend/accepted-requests");
  return result.data;
};

const getChatById = async (chatId) => {
  const result = await axiosInstance.get(`/chat/get-chat-byId/${chatId}`);
  return result.data;
};

const getChat = async (otherUserId) => {
  const result = await axiosInstance.get(`/chat/get-chat/${otherUserId}`);
  return result.data;
};

const getChatMessages = async (chatId, before) => {
  let url = `/chat/get-chat-messages/${chatId}`;
  if (before) {
    url += `?before=${before}`;
  }
  const result = await axiosInstance.get(url);
  return result.data;
};

const sendFileMessage = async (chatId, formData, setProgress) => {
  const res = await axiosInstance.post(`/message/send/${chatId}`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    onUploadProgress: (progressEvent) => {
      const percent = Math.round(
        (progressEvent.loaded * 100) / progressEvent.total,
      );
      if (setProgress) setProgress(percent);
    },
  });

  return res.data;
};

const searchMessages = async (chatId, q, page = 1, limit = 20) => {
  const result = await axiosInstance.get(
    `/message/search?chatId=${chatId}&q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`,
    {
      withCredentials: true,
    },
  );
  return result.data;
};

const semanticSearchMessages = async (chatId, q) => {
  const result = await axiosInstance.get(
    `/message/semantic-search?chatId=${chatId}&q=${encodeURIComponent(q)}`,
    {
      withCredentials: true,
    },
  );
  return result.data;
};



const getMyChats = async () => {
  const result = await axiosInstance.get("/chat/get-all-chats");
  return result.data;
};
 
// CREATE GROUP
const createGroup = async (groupData) => {
  const result = await axiosInstance.post("/chat/create-group", groupData, {
    headers: groupData instanceof FormData ? {} : { "Content-Type": "application/json" },
  });
  return result.data;
};
 
// UPDATE GROUP INFO
const updateGroupInfo = async (updateData) => {
  const result = await axiosInstance.post("/chat/update-group", updateData, {
    headers: updateData instanceof FormData ? {} : { "Content-Type": "application/json" },
  });
  return result.data;
};
 
// ADD MEMBER TO GROUP
const addMemberToGroup = async (addMemberData) => {
  const result = await axiosInstance.post("/chat/add-member", addMemberData);
  return result.data;
};
 
// MAKE ADMIN
const makeAdmin = async (makeAdminData) => {
  const result = await axiosInstance.post("/chat/make-admin", makeAdminData);
  return result.data;
};

// REMOVE ADMIN
const removeAdmin = async (removeAdminData) => {
  const result = await axiosInstance.post("/chat/remove-admin", removeAdminData);
  return result.data;
};

// LEAVE GROUP
const leaveGroup = async (chatId) => {
  const result = await axiosInstance.post("/chat/leave-group", { chatId });
  return result.data;
};
 
// REMOVE USER FROM GROUP
const removeUserFromGroup = async (removeData) => {
  const result = await axiosInstance.post("/chat/remove-user", removeData);
  return result.data;
};

// GET UNREAD SUMMARY
const getUnreadSummary = async (chatId) => {
  const result = await axiosInstance.post(`/chat/unread-summary/${chatId}`);
  return result.data;
};

// GET CALL HISTORY
const getCallHistory = async () => {
  const result = await axiosInstance.get("/call/get-history");
  return result.data;
};

const createMeeting = async (meetingData) => {
  const result = await axiosInstance.post("/meeting/create", meetingData);
  return result.data;
};

const getMeetingsForChat = async (chatId) => {
  const result = await axiosInstance.get(`/meeting/get-for-chat/${chatId}`);
  return result.data;
};

const cancelMeeting = async (meetingId) => {
  const result = await axiosInstance.put(`/meeting/cancel/${meetingId}`);
  return result.data;
};

const startMeeting = async (meetingId) => {
  const result = await axiosInstance.post(`/meeting/start/${meetingId}`);
  return result.data;
};

const getUpcomingMeetings = async () => {
  const result = await axiosInstance.get("/meeting/upcoming");
  return result.data;
};

export {
  getUser,
  register,
  verifyEmail,
  resendOtp,
  login,
  changeProfile,
  forgotPasswordRequest,
  resetPassword,
  logout,
  getFriends,
  getRecommendedUsers,
  sendRequest,
  acceptRequest,
  rejectRequest,
  getIncomingRequests,
  getOutgoingRequests,
  getAcceptedRequests,
  getChatById,
  getChat,
  getChatMessages,
  sendFileMessage,
  searchMessages,
  semanticSearchMessages,
  getMyChats,
  createGroup,
  updateGroupInfo,
  addMemberToGroup,
  makeAdmin,
  removeAdmin,
  leaveGroup,
  removeUserFromGroup,
  getUnreadSummary,
  getCallHistory,
  createMeeting,
  getMeetingsForChat,
  cancelMeeting,
  startMeeting,
  getUpcomingMeetings,
};