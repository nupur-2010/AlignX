import { axiosInstance } from "./axios.js";

export const getLiveKitToken = async (roomName) => {
  try {
    const res = await axiosInstance.post("/livekit/token", { roomName });
    const raw = res.data?.data?.token;
    console.log("[LIVEKIT] Token response.data:", JSON.stringify(res.data));
    console.log("[LIVEKIT] Token raw:", typeof raw, JSON.stringify(raw));
    const token = typeof raw === "string" ? raw : null;
    return token;
  } catch (err) {
    console.error("[LIVEKIT] Token request failed:", err?.response?.status, JSON.stringify(err?.response?.data));
    return null;
  }
};
