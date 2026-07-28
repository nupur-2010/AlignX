import { AccessToken } from "livekit-server-sdk";

export const createLiveKitToken = async (identity, roomName, name = "", metadata = "") => {
    const at = new AccessToken(
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET,
        { identity, name, metadata, ttl: "4h" },
    );
    at.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
    });
    return await at.toJwt();
};
