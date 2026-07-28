import { User } from "../models/user.model.js";
import { FriendRequest } from "../models/friendRequest.model.js";
import { Chat } from "../models/chat.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

const getFriends = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id)
        .select("friends")
        .populate("friends", "username fullname profilePhoto bio location");
    if (!user) {
        throw new APIerror(400, "Error in fetching connections");
    }
    return res
        .status(200)
        .json(
            new APIresponse(200, user.friends, "Connections fetched successfully"),
        );
});

const getRecommendedUsers = asyncHandler(async (req, res) => {
    const recommendedUsers = await User.find({
        _id: {
            $ne: req.user._id,
            $nin: [...req.user.friends, ...req.user.blockedUsers],
        },
        isProfileCompleted: true,
    }).select("username fullname profilePhoto bio location");
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                recommendedUsers,
                "Recommended users fetched successfully",
            ),
        );
});

const sendFriendRequest = asyncHandler(async (req, res) => {
    const senderId = req.user._id;
    const cleanId = (id) => id?.trim();
    let receiverId = cleanId(req.params.receiverId);
    if (!receiverId) {
        throw new APIerror(404, "ReceiverID not found");
    }
    const receiver = await User.findById(receiverId);
    if (!receiver) {
        throw new APIerror(404, "Receiver not found");
    }
    if (senderId.toString() === receiverId.toString()) {
        throw new APIerror(400, "Sender & Receiver are same");
    }
    if (
        req.user.friends.some((id) => id.toString() === receiverId.toString())
    ) {
        throw new APIerror(400, "You are already connected");
    }
    if (
        req.user.blockedUsers.some(
            (id) => id.toString() === receiverId.toString(),
        )
    ) {
        throw new APIerror(400, "Cannot send request to blocked users");
    }
    if (
        receiver.blockedUsers.some(
            (id) => id.toString() === senderId.toString(),
        )
    ) {
        throw new APIerror(
            400,
            "Cannot send request to user who has blocked you",
        );
    }
    const existingRequest = await FriendRequest.findOne({
        $or: [
            { sender: senderId, receiver: receiverId },
            { sender: receiverId, receiver: senderId },
        ],
    });
    if (existingRequest) {
        throw new APIerror(400, "Connection request already sent");
    }
    const friendRequest = await FriendRequest.create({
        sender: senderId,
        receiver: receiverId,
    });
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                friendRequest,
                "Connection request sent successfully",
            ),
        );
});

const acceptFriendRequest = asyncHandler(async (req, res) => {
    const cleanId = (id) => id?.trim();
    let friendRequestId = cleanId(req.params.friendRequestId);
    if (!friendRequestId) {
        throw new APIerror(404, "Connection request ID not found");
    }
    const friendRequest = await FriendRequest.findById(friendRequestId);
    if (!friendRequest) {
        throw new APIerror(404, "Connection request not found");
    }
    if (friendRequest.receiver.toString() !== req.user._id.toString()) {
        throw new APIerror(
            400,
            "You are not authorized to accept this connection request",
        );
    }
    if (friendRequest.status === "accepted") {
        throw new APIerror(400, "Connection request already accepted");
    }
    friendRequest.status = "accepted";
    await friendRequest.save();
    await User.findByIdAndUpdate(friendRequest.sender, {
        $addToSet: { friends: friendRequest.receiver },
    });
    await User.findByIdAndUpdate(friendRequest.receiver, {
        $addToSet: { friends: friendRequest.sender },
    });
    return res
        .status(200)
        .json(new APIresponse(200, {}, "Connection request accepted successfully"));
});

const rejectFriendRequest = asyncHandler(async (req, res) => {
    const cleanId = (id) => id?.trim();
    let friendRequestId = cleanId(req.params.friendRequestId);
    if (!friendRequestId) {
        throw new APIerror(404, "Connection request ID not found");
    }
    const friendRequest = await FriendRequest.findById(friendRequestId);
    if (!friendRequest) {
        throw new APIerror(404, "Connection request not found");
    }
    if (friendRequest.receiver.toString() !== req.user._id.toString()) {
        throw new APIerror(
            400,
            "You are not authorized to reject this connection request",
        );
    }
    if (friendRequest.status === "rejected") {
        throw new APIerror(400, "Connection request already rejected");
    }
    friendRequest.status = "rejected";
    await friendRequest.save();
    await FriendRequest.findByIdAndDelete(friendRequestId);
    return res
        .status(200)
        .json(new APIresponse(200, {}, "Connection request rejected successfully"));
});

const getIncomingFriendRequests = asyncHandler(async (req, res) => {
    const incomingFriendRequests = await FriendRequest.find({
        receiver: req.user._id,
        status: "pending",
    })
        .sort({ createdAt: -1 })
        .select("sender")
        .populate("sender", "username fullname profilePhoto bio location");
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                incomingFriendRequests,
                "Incoming connection requests fetched successfully",
            ),
        );
});

const getOutgoingFriendRequests = asyncHandler(async (req, res) => {
    const outgoingFriendRequests = await FriendRequest.find({
        sender: req.user._id,
        status: "pending",
    })
        .sort({ createdAt: -1 })
        .select("receiver")
        .populate("receiver", "username fullname profilePhoto bio location");
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                outgoingFriendRequests,
                "Outgoing connection requests fetched successfully",
            ),
        );
});

const getAcceptedFriendRequests = asyncHandler(async (req, res) => {
    const acceptedFriendRequests = await FriendRequest.find({
        sender: req.user._id,
        status: "accepted",
    })
        .sort({ updatedAt: -1 })
        .select("receiver")
        .populate("receiver", "username fullname profilePhoto bio location");
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                acceptedFriendRequests,
                "Accepted connection requests fetched successfully",
            ),
        );
});

const blockUser = asyncHandler(async (req, res) => {
    const blockedById = req.user._id;
    const cleanId = (id) => id?.trim();
    let blockedUserId = cleanId(req.params.blockedUserId);
    if (!blockedUserId) {
        throw new APIerror(404, "Blocked user ID not found");
    }
    const blockedUser = await User.findById(blockedUserId);
    if (!blockedUser) {
        throw new APIerror(404, "Blocked user not found");
    }
    if (blockedById.toString() === blockedUserId.toString()) {
        throw new APIerror(404, "You cannot block yourself");
    }
    if (
        req.user.blockedUsers.some(
            (id) => id.toString() === blockedUserId.toString(),
        )
    ) {
        throw new APIerror(400, "User is already blocked by you");
    }
    await User.findByIdAndUpdate(blockedById, {
        $addToSet: { blockedUsers: blockedUserId },
        $pull: { friends: blockedUserId },
    });
    await User.findByIdAndUpdate(blockedUserId, {
        $pull: { friends: blockedById },
    });
    await FriendRequest.deleteMany({
        $or: [
            { sender: blockedById, receiver: blockedUserId },
            { sender: blockedUserId, receiver: blockedById },
        ],
    });
    return res
        .status(200)
        .json(new APIresponse(200, {}, "User blocked successfully"));
});

const unblockUser = asyncHandler(async (req, res) => {
    const unblockedById = req.user._id;
    const cleanId = (id) => id?.trim();
    let unblockedUserId = cleanId(req.params.unblockedUserId);
    if (!unblockedUserId) {
        throw new APIerror(404, "Unblocked user ID not found");
    }
    const unblockedUser = await User.findById(unblockedUserId);
    if (!unblockedUser) {
        throw new APIerror(404, "Unblocked user not found");
    }
    await User.findByIdAndUpdate(unblockedById, {
        $pull: { blockedUsers: unblockedUserId },
    });
    return res
        .status(200)
        .json(new APIresponse(200, {}, "User unblocked successfully"));
});

export {
    getFriends,
    getRecommendedUsers,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    getIncomingFriendRequests,
    getOutgoingFriendRequests,
    getAcceptedFriendRequests,
    blockUser,
    unblockUser,
};
