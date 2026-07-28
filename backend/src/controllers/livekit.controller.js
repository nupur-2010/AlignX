import { Chat } from "../models/chat.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { createLiveKitToken } from "../utils/livekit.js";

const generateToken = asyncHandler(async (req, res) => {
    const { roomName } = req.body;
    if (!roomName) throw new APIerror(400, "roomName is required");

    const chat = await Chat.findById(roomName);
    if (!chat) throw new APIerror(404, "Chat not found");

    const isParticipant = chat.participants.some(
        (p) => p.user.toString() === req.user._id.toString(),
    );
    if (!isParticipant) throw new APIerror(403, "Not a participant of this room");

    const token = await createLiveKitToken(
        req.user._id.toString(),
        roomName,
        req.user.username || "",
        JSON.stringify({ profilePhoto: req.user.profilePhoto || "" }),
    );
    return res
        .status(200)
        .json(new APIresponse(200, { token }, "LiveKit token generated"));
});

export { generateToken };
